import crypto from 'crypto';
import { pool } from '../config/db.js';
import { sendExpoPushNotifications } from '../utils/queueEvents.js';

const phoneDigitsFromContact = (value) => {
  const match = String(value || '').match(/\+?\d[\d\s().-]{7,}\d/);
  const digits = match?.[0].replace(/\D/g, '') || '';
  return digits.length >= 10 ? digits.slice(-10) : null;
};

const escapeHtml = (value) => String(value ?? 'Not provided')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const emergencyDetailsPage = (details) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>MediRaksha Emergency Details</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#fff7f7;color:#172033;font:16px system-ui,-apple-system,Segoe UI,sans-serif;padding:24px}
main{max-width:560px;margin:24px auto;background:#fff;border:1px solid #fecaca;border-radius:22px;padding:24px;box-shadow:0 12px 30px #7f1d1d12}
.brand{color:#991b1b;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}h1{font-size:28px;color:#450a0a;margin:8px 0 4px}.status{color:#64748b;margin:0 0 22px}
.item{padding:14px 0;border-top:1px solid #fee2e2}.label{display:block;color:#7f1d1d;font-size:12px;font-weight:800;text-transform:uppercase;margin-bottom:4px}.value{font-weight:650;overflow-wrap:anywhere}
a{display:inline-block;margin-top:16px;background:#991b1b;color:#fff;text-decoration:none;font-weight:800;padding:12px 16px;border-radius:12px}.note{font-size:12px;color:#64748b;margin-top:20px;line-height:1.5}
</style></head><body><main><div class="brand">MediRaksha • Emergency record</div><h1>${escapeHtml(details.name)}</h1><p class="status">${escapeHtml(details.status)} • ID ${escapeHtml(details.emergency_id)}</p>
<div class="item"><span class="label">Blood group</span><span class="value">${escapeHtml(details.blood_group)}</span></div>
<div class="item"><span class="label">Age / gender</span><span class="value">${escapeHtml(details.age)} / ${escapeHtml(details.gender)}</span></div>
<div class="item"><span class="label">Email</span><span class="value">${escapeHtml(details.email)}</span></div>
<div class="item"><span class="label">Allergies</span><span class="value">${escapeHtml(details.allergies)}</span></div>
<div class="item"><span class="label">Known conditions</span><span class="value">${escapeHtml(details.conditions)}</span></div>
<div class="item"><span class="label">Emergency contact</span><span class="value">${escapeHtml(details.emergency_contact)}</span></div>
<div class="item"><span class="label">Health remarks</span><span class="value">${escapeHtml(details.health_remarks)}</span></div>
<div class="item"><span class="label">Patient phone</span><span class="value">${escapeHtml(details.phone)}</span></div>
<a href="${escapeHtml(details.maps_url)}" rel="noopener noreferrer">Open emergency location</a>
<p class="note">This emergency link is temporary and expires at ${escapeHtml(details.expires_at)}. Share these details only with people helping the patient.</p>
</main></body></html>`;

const ensureEmergencyTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "Emergency" (
      "id" SERIAL PRIMARY KEY,
      "emergencyId" VARCHAR UNIQUE NOT NULL,
      "userId" INTEGER NOT NULL,
      "userRole" VARCHAR DEFAULT 'user',
      "latitude" NUMERIC(10, 7) NOT NULL,
      "longitude" NUMERIC(10, 7) NOT NULL,
      "locationAccuracy" NUMERIC(8, 2),
      "emergencyToken" VARCHAR UNIQUE NOT NULL,
      "tokenExpiresAt" TIMESTAMP NOT NULL,
      "qrPayload" TEXT NOT NULL,
      "status" VARCHAR DEFAULT 'active',
      "familyNotificationsQueued" INTEGER DEFAULT 0,
      "resolvedAt" TIMESTAMP,
      "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      "updated_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);
};

/**
 * POST /api/emergency/create
 * Creates an active SOS emergency alert with GPS coordinates, responder QR payload, and short-lived token.
 */
export const createEmergency = async (req, res) => {
  const userId = req.user?.id;
  const userRole = req.user?.role || 'user';
  const { latitude, longitude, location_accuracy } = req.body || {};

  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return res.status(400).json({
      success: false,
      message: 'Valid latitude and longitude coordinates are required.',
    });
  }

  const accuracy = location_accuracy !== undefined && location_accuracy !== null && Number.isFinite(Number(location_accuracy))
    ? Number(location_accuracy)
    : null;

  try {
    await ensureEmergencyTable();

    // Fetch patient/user profile & emergency contact summary if available
    let personName = 'MediRaksha User';
    let personPhone = null;
    let personEmail = null;
    let personAge = null;
    let personGender = null;
    let emergencyContact = null;
    let bloodGroup = null;
    let allergies = null;
    let knownConditions = null;
    let healthRemarks = null;

    try {
      if (userRole === 'doctor') {
        const { rows } = await pool.query(`SELECT name, number, email, age, gender FROM "Doctor" WHERE id = $1`, [userId]);
        if (rows[0]) {
          personName = rows[0].name || personName;
          personPhone = rows[0].number || null;
          personEmail = rows[0].email || null;
          personAge = rows[0].age ?? null;
          personGender = rows[0].gender || null;
        }
      } else {
        const { rows } = await pool.query(`SELECT name, number, email, age, gender FROM "User" WHERE id = $1`, [userId]);
        if (rows[0]) {
          personName = rows[0].name || personName;
          personPhone = rows[0].number || null;
          personEmail = rows[0].email || null;
          personAge = rows[0].age ?? null;
          personGender = rows[0].gender || null;
        }
        const { rows: summaryRows } = await pool.query(
          `SELECT "bloodGroup", "knownConditions", allergies, "emergencyContact", "healthRemarks"
           FROM "PatientSummary" WHERE "userId" = $1 LIMIT 1`,
          [userId]
        );
        if (summaryRows[0]) {
          bloodGroup = summaryRows[0].bloodGroup || null;
          knownConditions = summaryRows[0].knownConditions || null;
          allergies = summaryRows[0].allergies || null;
          emergencyContact = summaryRows[0].emergencyContact || null;
          healthRemarks = summaryRows[0].healthRemarks || null;
        }
      }
    } catch (lookupErr) {
      console.warn('Emergency profile lookup warning:', lookupErr.message);
    }

    const emergencyId = `EMG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const emergencyToken = crypto.randomBytes(12).toString('hex').toUpperCase();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    const familyPhoneDigits = phoneDigitsFromContact(emergencyContact);

    const mapsUrl = `https://maps.google.com/?q=${lat},${lng}`;
    const qrPayload = [
      'MEDIRAKSHA EMERGENCY DETAILS',
      `Emergency ID: ${emergencyId}`,
      `Token: ${emergencyToken}`,
      `Patient: ${personName || 'Not provided'}`,
      `Age: ${personAge ?? 'Not provided'}`,
      `Gender: ${personGender || 'Not provided'}`,
      `Phone: ${personPhone || 'Not provided'}`,
      `Email: ${personEmail || 'Not provided'}`,
      `Location: ${lat}, ${lng}`,
      `Map: ${mapsUrl}`,
      `Blood group: ${bloodGroup || 'Not provided'}`,
      `Known conditions: ${knownConditions || 'Not provided'}`,
      `Allergies: ${allergies || 'Not provided'}`,
      `Emergency contact: ${emergencyContact || 'Not provided'}`,
      `Health remarks: ${healthRemarks || 'Not provided'}`,
      `Expires: ${expiresAt.toISOString()}`,
    ].join('\n');

    const { rows } = await pool.query(
      `INSERT INTO "Emergency"
       ("emergencyId", "userId", "userRole", "latitude", "longitude", "locationAccuracy", "emergencyToken", "tokenExpiresAt", "qrPayload", "status", "familyNotificationsQueued")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', $10)
       RETURNING "emergencyId", "status", "emergencyToken", "tokenExpiresAt", "qrPayload", "familyNotificationsQueued", "created_at"`,
      [emergencyId, userId, userRole, lat, lng, accuracy, emergencyToken, expiresAt, qrPayload, 0]
    );

    const created = rows[0];
    let familyNotificationsSent = 0;
    if (familyPhoneDigits && userRole !== 'doctor') {
      try {
        const { rows: contacts } = await pool.query(
          `SELECT "expoPushToken" FROM "User"
           WHERE "expoPushToken" IS NOT NULL
             AND id <> $2
             AND RIGHT(regexp_replace(COALESCE(number::text, ''), '[^0-9]', '', 'g'), 10) = $1`,
          [familyPhoneDigits, userId]
        );
        familyNotificationsSent = await sendExpoPushNotifications(
          contacts.map((contact) => contact.expoPushToken),
          'Emergency SOS',
          `${personName} needs help. Emergency location: ${mapsUrl}`,
          { type: 'emergency_sos', emergency_id: emergencyId, token: emergencyToken, maps_url: mapsUrl }
        );
        if (familyNotificationsSent) {
          await pool.query(
            `UPDATE "Emergency" SET "familyNotificationsQueued" = $1 WHERE "emergencyId" = $2`,
            [familyNotificationsSent, emergencyId]
          );
        }
      } catch (notificationError) {
        console.warn('Emergency contact push notification skipped:', notificationError?.message || notificationError);
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Emergency SOS alert created successfully.',
      data: {
        emergency_id: created.emergencyId,
        status: created.status,
        emergency_token: created.emergencyToken,
        token_expires_at: new Date(created.tokenExpiresAt).toISOString(),
        qr_payload: created.qrPayload,
        family_notifications_queued: familyNotificationsSent,
        family_notifications_sent: familyNotificationsSent,
        created_at: new Date(created.created_at).toISOString(),
      },
    });
  } catch (error) {
    console.error('createEmergency error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while creating emergency alert.',
    });
  }
};

/**
 * GET /api/emergency/my
 * Lists emergency alerts created by the authenticated user.
 */
export const getMyEmergencies = async (req, res) => {
  try {
    await ensureEmergencyTable();
    const { rows } = await pool.query(
      `SELECT "emergencyId" AS emergency_id, status, "latitude", "longitude", "emergencyToken" AS emergency_token,
              "tokenExpiresAt" AS token_expires_at, "qrPayload" AS qr_payload,
              "familyNotificationsQueued" AS family_notifications_queued, created_at
       FROM "Emergency"
       WHERE "userId" = $1 AND "userRole" = $2
       ORDER BY created_at DESC
       LIMIT 20`,
      [req.user.id, req.user.role]
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error('getMyEmergencies error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * GET /api/emergency/verify/:token
 * Allows responders to verify an emergency token and retrieve location + medical summary.
 */
export const verifyEmergencyToken = async (req, res) => {
  const token = String(req.params.token || '').trim().toUpperCase();
  if (!token) {
    return res.status(400).json({ success: false, message: 'Emergency token is required.' });
  }

  try {
    await ensureEmergencyTable();
    const { rows } = await pool.query(
      `SELECT "emergencyId" AS emergency_id, status, latitude, longitude, "locationAccuracy" AS location_accuracy,
              "tokenExpiresAt" AS token_expires_at, "qrPayload" AS qr_payload, "userId" AS user_id,
              "userRole" AS user_role, created_at
       FROM "Emergency"
       WHERE "emergencyToken" = $1
       LIMIT 1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Emergency token not found.' });
    }

    const record = rows[0];
    const isExpired = new Date(record.token_expires_at).getTime() < Date.now();
    if (req.accepts(['json', 'html']) === 'html') {
      res.set('Cache-Control', 'no-store');
      res.type('html');
      if (isExpired || record.status !== 'active') {
        return res.status(200).send(emergencyDetailsPage({
          name: 'Emergency link unavailable', status: 'This emergency link has expired or been resolved',
          emergency_id: record.emergency_id, blood_group: null, allergies: null, conditions: null,
          emergency_contact: null, health_remarks: null, age: null, gender: null, email: null,
          phone: null, maps_url: '#', expires_at: new Date(record.token_expires_at).toLocaleString(),
        }));
      }

      let name = 'MediRaksha User';
      let phone = null;
      let email = null;
      let age = null;
      let gender = null;
      let summary = {};
      if (record.user_role === 'doctor') {
        const { rows: people } = await pool.query(`SELECT name, number, email, age, gender FROM "Doctor" WHERE id = $1`, [record.user_id]);
        name = people[0]?.name || name;
        phone = people[0]?.number || null;
        email = people[0]?.email || null;
        age = people[0]?.age ?? null;
        gender = people[0]?.gender || null;
      } else {
        const { rows: people } = await pool.query(`SELECT name, number, email, age, gender FROM "User" WHERE id = $1`, [record.user_id]);
        name = people[0]?.name || name;
        phone = people[0]?.number || null;
        email = people[0]?.email || null;
        age = people[0]?.age ?? null;
        gender = people[0]?.gender || null;
        const { rows: summaries } = await pool.query(
          `SELECT "bloodGroup", "knownConditions", allergies, "emergencyContact", "healthRemarks"
           FROM "PatientSummary" WHERE "userId" = $1 LIMIT 1`,
          [record.user_id]
        );
        summary = summaries[0] || {};
      }
      const lat = Number(record.latitude);
      const lng = Number(record.longitude);
      return res.status(200).send(emergencyDetailsPage({
        name, phone, status: 'Active emergency', emergency_id: record.emergency_id,
        email, age, gender,
        blood_group: summary.bloodGroup, allergies: summary.allergies,
        conditions: summary.knownConditions, emergency_contact: summary.emergencyContact,
        health_remarks: summary.healthRemarks,
        maps_url: `https://maps.google.com/?q=${lat},${lng}`,
        expires_at: new Date(record.token_expires_at).toLocaleString(),
      }));
    }
    res.set('Cache-Control', 'no-store');
    if (isExpired || record.status !== 'active') {
      return res.status(410).json({ success: false, message: 'Emergency link expired or resolved.' });
    }
    const publicRecord = { ...record };
    delete publicRecord.user_id;
    delete publicRecord.user_role;
    return res.status(200).json({
      success: true,
      data: {
        ...publicRecord,
        expired: isExpired,
      },
    });
  } catch (error) {
    console.error('verifyEmergencyToken error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * PATCH /api/emergency/:emergencyId/resolve
 * Marks an active emergency alert as resolved.
 */
export const resolveEmergency = async (req, res) => {
  const { emergencyId } = req.params;
  try {
    await ensureEmergencyTable();
    const { rows } = await pool.query(
      `UPDATE "Emergency"
       SET status = 'resolved', "resolvedAt" = NOW(), updated_at = NOW()
       WHERE "emergencyId" = $1 AND "userId" = $2 AND "userRole" = $3
       RETURNING "emergencyId" AS emergency_id, status, "resolvedAt" AS resolved_at`,
      [emergencyId, req.user.id, req.user.role]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Emergency record not found.' });
    }

    return res.status(200).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error('resolveEmergency error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};
