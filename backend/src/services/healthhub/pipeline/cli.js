import 'dotenv/config';
import { pool } from '../../../config/db.js';
import * as P from './index.js';
import { pendingRequests, QUEUE } from './llm.js';

// Single entry point:  npm run healthhub:pipeline -- <command> [options]
const HELP = `MediRaksha Health Hub content pipeline

  npm run healthhub:pipeline -- <command> [options]

Commands
  inventory            build DISEASE_MASTER_INVENTORY.csv (every condition, duplicates, completeness)
  pilot                run a small batch spread across categories (--limit N, default 12)
  run                  run the complete pipeline for every article not yet finished
  resume               same as run: continues unfinished articles, never repeats finished stages
  retry-failed         reset failed articles (and with --manual, the manual-review queue) and run again
  update               find articles whose sources changed or are stale and regenerate them
  adopt                create DRAFT placeholders for real new diseases covered by 2+ official sources (never public)
  queue                list AI requests waiting for an answer (session provider, the default)
  report               regenerate the progress, quality and compliance reports
  status               print a short summary

Options
  --limit N  --slug a,b  --category cardiovascular  --concurrency N  --per-category N  --manual  --new-only
Environment: GEMINI_API_KEY or ANTHROPIC_API_KEY; HEALTHHUB_PIPELINE_RPM (requests/minute, default 8); HEALTHHUB_PIPELINE_CONCURRENCY (default 3).
Nothing is ever published by this tool: finished articles become pending revisions awaiting clinical approval.`;

const args = process.argv.slice(2);
const cmd = args.shift();
const opt = (n) => { const i = args.indexOf(`--${n}`); return i < 0 ? undefined : args[i + 1]; };
const opts = {
  limit: opt('limit') ? parseInt(opt('limit'), 10) : undefined,
  slugs: opt('slug') ? opt('slug').split(',') : undefined,
  category: opt('category'), concurrency: opt('concurrency') ? parseInt(opt('concurrency'), 10) : undefined,
  perCategory: opt('per-category') ? parseInt(opt('per-category'), 10) : undefined, manual: args.includes('--manual'), newOnly: args.includes('--new-only'),
};

try {
  let out;
  if (cmd === 'inventory') { const r = await P.inventory(); out = { ...r.written, orphan_seed: r.inv.orphan_seed_slugs.length }; }
  else if (cmd === 'pilot') out = await P.run({ ...opts, pilot: true });
  else if (cmd === 'run' || cmd === 'resume') out = await P.run(opts);
  else if (cmd === 'retry-failed') out = await P.retryFailed(opts);
  else if (cmd === 'update') out = await P.updateOutdated(opts);
  else if (cmd === 'adopt') { const { adoptTopics } = await import('./adopt.js'); const r = await adoptTopics({ limit: opts.limit }); out = { ...r, slugs: r.slugs.length }; }
  else if (cmd === 'queue') out = { dir: QUEUE.req, answers_to: QUEUE.res, pending: pendingRequests() };
  else if (cmd === 'report' || cmd === 'status') out = await P.report();
  else { console.log(HELP); process.exit(cmd ? 1 : 0); }
  console.log(JSON.stringify(out, (k, v) => (k === 'results' && Array.isArray(v) && v.length > 25 ? `${v.length} items` : v), 2));
} catch (e) {
  console.error('pipeline error:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => {});
}
