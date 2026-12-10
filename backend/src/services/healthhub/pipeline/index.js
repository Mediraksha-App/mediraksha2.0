import { pool } from '../../../config/db.js';
import { STATUS, STAGES, SETTINGS } from './config.js';
import * as S from './state.js';
import { buildInventory, writeInventory } from './inventory.js';
import { runBatch, isDone } from './orchestrator.js';
import { writeReports } from './report.js';
import { llmAvailable, QuotaExhausted } from './llm.js';

// Public entry points used by the CLI (and tests). One function per operation in the brief.

const select = (rows, { slugs, category, limit }) => {
  let r = rows;
  if (slugs?.length) r = r.filter((x) => slugs.includes(x.slug));
  if (category) r = r.filter((x) => x.category === category);
  if (limit) r = r.slice(0, limit);
  return r;
};

const withLock = async (fn) => {
  if (!S.acquireLock()) throw new Error('another pipeline process is already running (lock held)');
  try { return await fn(); } finally { S.releaseLock(); }
};

export const inventory = async () => { S.loadLedger(); const inv = await buildInventory({ ledger: S.getLedger() }); return { inv, written: writeInventory(inv) }; };

/** A spread across categories for the pilot: the shortest existing articles first (the ones needing most work). */
export const pilotSet = (rows, perCategory = 1, max = 12) => {
  const seen = new Map(); const out = [];
  for (const r of [...rows].filter((x) => x.reference_count >= 2 || S.getRecord(x.slug)).sort((a, b) => a.words - b.words)) {
    if ((seen.get(r.category) || 0) >= perCategory) continue;
    seen.set(r.category, (seen.get(r.category) || 0) + 1); out.push(r);
    if (out.length >= max) break;
  }
  return out;
};

export const run = async (opts = {}) => withLock(async () => {
  if (!llmAvailable()) throw new Error('No AI key configured (GEMINI_API_KEY or ANTHROPIC_API_KEY); nothing can be generated');
  S.loadLedger();
  const { rows } = await buildInventory({ ledger: S.getLedger() });
  let pool_ = rows.filter((r) => !isDone(S.getRecord(r.slug)) && S.getRecord(r.slug)?.status !== STATUS.MANUAL_REVIEW && S.getRecord(r.slug)?.status !== STATUS.FAILED);
  if (opts.pilot) pool_ = pilotSet(pool_, opts.perCategory || 1, opts.limit || 12);
  // Brand-new (draft) articles first when asked: new diseases are written before the existing ones are expanded.
  if (opts.newOnly) pool_ = pool_.filter((r) => r.db_status === 'draft');
  // Unfinished articles first, so a resumed run completes them before starting new ones.
  pool_.sort((a, b) => Number(!!S.getRecord(b.slug)) - Number(!!S.getRecord(a.slug)));
  const targets = select(pool_, opts);
  const out = await runBatch(targets, { concurrency: opts.concurrency });
  const summary = await writeReports();
  return { selected: targets.length, ...out, summary };
});

export const resume = (opts) => run(opts);

export const retryFailed = async (opts = {}) => withLock(async () => {
  S.loadLedger();
  const selected = opts.slugs?.length ? new Set(opts.slugs) : null;
  let n = 0;
  for (const r of Object.values(S.getLedger().articles)) {
    if ((!selected || selected.has(r.slug)) && (r.status === STATUS.FAILED || (opts.manual && r.status === STATUS.MANUAL_REVIEW))) {
      r.error_count = 0; r.manual_review = null; r.last_error = null; r.rewrite_cycles = 0;
      for (const s of STAGES) if (r.stages[s].status !== 'passed') r.stages[s] = { status: 'pending', attempts: 0 };
      S.setStatus(r, STATUS.NOT_STARTED, 'reset for retry'); n++;
    }
  }
  return { reset: n };
}).then(async (r) => ({ ...r, ...(await run(opts)) }));

/** Marks articles for regeneration: sources changed since the last run, or the last pipeline run is too old. */
export const markOutdated = async () => {
  S.loadLedger();
  const stale = (await pool.query(
    `SELECT c.slug FROM health_conditions c JOIN health_content_review_tasks t ON t.condition_id = c.id
      WHERE t.status = 'open' AND t.task_type IN ('source_changed','review_due')`)).rows.map((r) => r.slug);
  const marked = [];
  const cutoff = Date.now() - SETTINGS.staleDays() * 86400000;
  for (const r of Object.values(S.getLedger().articles)) {
    const old = r.stages.save?.completed_at && Date.parse(r.stages.save.completed_at) < cutoff;
    if ((stale.includes(r.slug) || old) && isDone(r) && r.status !== STATUS.PUBLISHED) {
      for (const s of STAGES) r.stages[s] = { status: 'pending', attempts: 0 };
      r.rewrite_cycles = 0; r.manual_review = null;
      S.setStatus(r, STATUS.UPDATE_REQUIRED, stale.includes(r.slug) ? 'source page changed' : 'older than the update interval'); marked.push(r.slug);
    }
  }
  return { marked, flagged_live_with_changed_sources: stale };
};

export const updateOutdated = async (opts) => { const m = await markOutdated(); return { ...m, ...(m.marked.length ? await run({ ...opts, slugs: m.marked }) : {}) }; };

export const report = async () => { S.loadLedger(); return writeReports(); };
export { QuotaExhausted };
