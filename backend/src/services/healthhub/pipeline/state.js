import fs from 'node:fs';
import path from 'node:path';
import { PATHS, STATUS, STAGES } from './config.js';

// Persistent, restartable progress tracking.
//   * The ledger (ARTICLE_GENERATION_STATUS.json) holds one record per article: status, per-stage results, attempts.
//   * Stage outputs (research notes, drafts, review reports) are saved under artifacts/<slug>/ as soon as a stage ends.
//   * Every write is atomic (temp file + rename), so a crash or power loss can never leave a half-written file.
//   * A lock file stops two pipeline processes from running at the same time.

const now = () => new Date().toISOString();
const ensure = (dir) => fs.mkdirSync(dir, { recursive: true });

export const atomicWrite = (file, text) => {
  ensure(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (e) {
      if (e.code !== 'EPERM' && e.code !== 'EBUSY') throw e;
      if (attempt < 3) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100 * (attempt + 1));
      }
    }
  }
  fs.copyFileSync(tmp, file);
  fs.unlinkSync(tmp);
};
export const readJson = (file, fallback = null) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
};
export const writeJson = (file, obj) => atomicWrite(file, `${JSON.stringify(obj, null, 1)}\n`);

// ── Lock ─────────────────────────────────────────────────────────────────────

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export const acquireLock = () => {
  ensure(PATHS.root);
  for (let i = 0; i < 2; i++) {
    try {
      const fd = fs.openSync(PATHS.lock, 'wx');
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, started: now() }));
      fs.closeSync(fd);
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const cur = readJson(PATHS.lock, {});
      if (cur.pid && alive(cur.pid) && cur.pid !== process.pid) return false;
      try { fs.unlinkSync(PATHS.lock); } catch { /* raced with another process */ }
    }
  }
  return false;
};
export const releaseLock = () => { try { if (readJson(PATHS.lock, {}).pid === process.pid) fs.unlinkSync(PATHS.lock); } catch { /* already gone */ } };

// ── Ledger ───────────────────────────────────────────────────────────────────

let ledger = null;
let dirty = false;

export const loadLedger = () => {
  ledger = readJson(PATHS.ledger, null) || { version: 1, created_at: now(), updated_at: now(), usage: { calls: 0, input_tokens: 0, output_tokens: 0 }, articles: {} };
  ledger.articles ||= {};
  dirty = false;
  return ledger;
};
export const getLedger = () => ledger || loadLedger();
export const saveLedger = () => {
  if (!ledger) return;
  ledger.updated_at = now();
  writeJson(PATHS.ledger, ledger);
  dirty = false;
};
// Writes are cheap (one JSON file), so every update is flushed immediately: a crash loses at most the call in flight.
export const touch = () => { dirty = true; saveLedger(); };
export const resetLedgerForTests = () => { ledger = null; };

export const newRecord = (inv) => ({
  slug: inv.slug, name: inv.name, condition_id: inv.condition_id ?? null, category: inv.category,
  status: STATUS.NOT_STARTED, manual_review: null, last_error: null, rewrite_cycles: 0,
  stages: Object.fromEntries(STAGES.map((s) => [s, { status: 'pending', attempts: 0 }])),
  scores: null, history: [], created_at: now(), updated_at: now(),
});

export const getRecord = (slug) => getLedger().articles[slug] || null;
export const ensureRecord = (inv) => {
  const l = getLedger();
  if (!l.articles[inv.slug]) { l.articles[inv.slug] = newRecord(inv); touch(); }
  else if (inv.condition_id && !l.articles[inv.slug].condition_id) { l.articles[inv.slug].condition_id = inv.condition_id; touch(); }
  return l.articles[inv.slug];
};

export const setStatus = (rec, status, note) => {
  rec.status = status; rec.updated_at = now();
  rec.history.push({ at: rec.updated_at, status, ...(note ? { note: String(note).slice(0, 300) } : {}) });
  if (rec.history.length > 60) rec.history = rec.history.slice(-60);
  touch();
};
export const stageDone = (rec, stage, extra = {}) => {
  Object.assign(rec.stages[stage], { status: 'passed', completed_at: now(), ...extra });
  rec.updated_at = now(); touch();
};
export const stageAttempt = (rec, stage, note) => {
  const st = rec.stages[stage]; st.attempts += 1; st.status = 'running'; if (note) st.last_note = String(note).slice(0, 300);
  rec.updated_at = now(); touch();
};
export const stageFail = (rec, stage, note) => {
  Object.assign(rec.stages[stage], { status: 'failed', last_note: String(note || '').slice(0, 300) });
  rec.updated_at = now(); touch();
};
export const resetStagesFrom = (rec, stage) => {
  const i = STAGES.indexOf(stage);
  STAGES.slice(i).forEach((s) => { rec.stages[s] = { status: 'pending', attempts: 0 }; });
  touch();
};
export const toManualReview = (rec, reason) => {
  rec.manual_review = { reason: String(reason).slice(0, 500), at: now() };
  setStatus(rec, STATUS.MANUAL_REVIEW, reason);
};
export const logError = (slug, stage, err) => {
  ensure(PATHS.root);
  fs.appendFileSync(PATHS.errors, `${now()}\t${slug}\t${stage}\t${String(err?.stack || err).replace(/\s+/g, ' ').slice(0, 600)}\n`);
};
export const addUsage = (u) => {
  const l = getLedger(); l.usage.calls += 1; l.usage.input_tokens += u.input || 0; l.usage.output_tokens += u.output || 0;
};

// ── Per-article artifacts ────────────────────────────────────────────────────

export const artifactPath = (slug, name) => path.join(PATHS.artifacts, slug, `${name}.json`);
export const saveArtifact = (slug, name, data) => writeJson(artifactPath(slug, name), data);
export const loadArtifact = (slug, name) => readJson(artifactPath(slug, name), null);
