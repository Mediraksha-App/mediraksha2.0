import { pool } from '../config/db.js';

let ready;
export async function ensureResetTable() {
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS password_resets (
    account_role text NOT NULL, account_id bigint NOT NULL,
    digest text, sent_at timestamptz, attempts integer NOT NULL DEFAULT 0,
    changed_at timestamptz, PRIMARY KEY (account_role, account_id)
  )`).catch(error => {
    ready = undefined;
    throw error;
  });
  await ready;
}

export async function sessionIsCurrent({role, id, iat, issuedMs}) {
  // Existing web sessions also work before recovery is first configured.
  if (!ready && !(await pool.query("SELECT to_regclass('password_resets') AS resets")).rows[0].resets) return true;
  const result = await pool.query(
    'SELECT changed_at FROM password_resets WHERE account_role=$1 AND account_id=$2',
    [role, id]
  );
  const changed = result.rows[0]?.changed_at;
  return !changed || (issuedMs ?? iat * 1000) > new Date(changed).getTime();
}
