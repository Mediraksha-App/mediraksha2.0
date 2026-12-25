import { createHmac, randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { validateEmail, validatePassword } from '../utils/security.js';
import { ensureResetTable } from '../utils/passwordResets.js';

const accepted = { success: true, message: 'If the account exists, check your email for a reset code.' };
const invalid = 'Invalid or expired code. Request a new code if needed.';
const fail = (res, status, message) => res.status(status).json({success: false, message});

async function sendCode(email, role, code) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({
      from: process.env.RESET_EMAIL_FROM, to: [email],
      subject: 'MediRaksha ' + role + ' password reset',
      text: `Your MediRaksha ${role} reset code is ${code}. It expires in 10 minutes. Never share it. If you did not request this, ignore this email.`
    })
  });
  if (!response.ok) throw Object.assign(new Error('Email rejected'), {code: response.status});
}

export function recoveryHandler(reset) {
  return async (req, res) => {
    const {role, email, code, password} = req.body ?? {};
    const table = role === 'doctor' ? '"Doctor"' : role === 'patient' ? '"User"' : null;
    const accountRole = role === 'doctor' ? 'doctor' : 'user';
    const address = validateEmail(email).normalizedEmail;
    if (!table || !address || address.length > 254) return fail(res, 400, 'Choose an account type and enter a valid email.');
    if (reset) {
      if (typeof code !== 'string' || !/^\d{8}$/.test(code)) return fail(res, 400, invalid);
      const check = validatePassword(password);
      if (!check.isValid) return fail(res, 400, check.message);
    }
    if (!process.env.JWT_SECRET || (!reset && (!process.env.RESEND_API_KEY || !process.env.RESET_EMAIL_FROM))) {
      return fail(res, 503, 'Password recovery is not configured. Please contact support.');
    }
    const digest = value => createHmac('sha256', process.env.JWT_SECRET)
      .update(JSON.stringify(['password-reset', role, address, value])).digest('hex');
    try {
      await ensureResetTable();
      if (!reset) {
        const pin = String(randomInt(100000000)).padStart(8, '0');
        const hash = digest(pin);
        const issued = await pool.query(`
          INSERT INTO password_resets (account_role, account_id, digest, sent_at)
          SELECT $1, id, $2, now() FROM ${table} WHERE lower(email)=$3
          ON CONFLICT (account_role, account_id) DO UPDATE
          SET digest=EXCLUDED.digest, sent_at=now(), attempts=0
          WHERE password_resets.sent_at <= now() - interval '1 minute'
          RETURNING account_id`, [accountRole, hash, address]);
        if (issued.rows.length) {
          try {
            await sendCode(address, role, pin);
          } catch (error) {
            console.error('Reset email delivery failed', error.code ?? error.name);
            await pool.query('UPDATE password_resets SET digest=NULL, sent_at=to_timestamp(0) WHERE digest=$1', [hash]);
          }
        }
        return res.json(accepted);
      }

      // Reserve one attempt atomically. A concurrent resend or successful reset
      // invalidates the digest before the final password write.
      const hash = digest(code);
      const attempt = await pool.query(`
        UPDATE password_resets r SET attempts=attempts+1 FROM ${table} a
        WHERE r.account_role=$1 AND r.account_id=a.id AND lower(a.email)=$2
          AND r.digest IS NOT NULL AND r.attempts < 5 AND r.sent_at > now() - interval '10 minutes'
        RETURNING r.account_id, r.digest=$3 AS matches`, [accountRole, address, hash]);
      const row = attempt.rows[0];
      if (!row?.matches) return fail(res, 400, invalid);
      const passwordHash = await bcrypt.hash(password, 10);
      const updated = await pool.query(`
        WITH consumed AS (
          UPDATE password_resets SET digest=NULL, changed_at=clock_timestamp()
          WHERE account_role=$1 AND account_id=$2 AND digest=$3
            AND sent_at > now() - interval '10 minutes' RETURNING account_id
        )
        UPDATE ${table} SET password=$4 WHERE id IN (SELECT account_id FROM consumed)
          AND lower(email)=$5 RETURNING id`, [accountRole, row.account_id, hash, passwordHash, address]);
      if (!updated.rows.length) return fail(res, 400, invalid);
      return res.json({success: true});
    } catch (error) {
      console.error('Password recovery failed', error.code ?? error.name);
      return fail(res, 503, 'Password recovery is temporarily unavailable. Please try again later.');
    }
  };
}
