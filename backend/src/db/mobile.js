import { readFileSync } from 'node:fs';
import { pool } from '../config/db.js';

const migration = readFileSync(new URL('./mobile.sql', import.meta.url), 'utf8');
let ready;

export async function initializeMobile() {
  // A single transaction serializes concurrent instances during rollout.
  ready ??= pool.query('SELECT pg_advisory_xact_lock(7024191);\n' + migration)
    .catch(error => { ready = undefined; throw error; });
  await ready;
}

export async function mobileSchema(req, res, next) {
  try {
    await initializeMobile();
    next();
  } catch (error) {
    console.error('Mobile schema initialization failed', error.code);
    res.status(503).json({ success: false, message: 'Mobile services unavailable.' });
  }
}
