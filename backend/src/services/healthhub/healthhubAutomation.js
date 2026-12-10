import { runMonitor } from './healthhubMonitorService.js';
import { syncCatalog, getCatalogSummary } from './healthhubCatalogService.js';
import { draftNewTopics, draftChangedArticles, draftingAvailable, draftProvider, autoPublish } from './healthhubDraftService.js';

// Phase 5: the one job the scheduler runs. In order:
//   1. monitor    - re-check the pages our articles cite; open review tasks for any that changed (Phase 3)
//   2. discovery  - refresh the list of every condition the sources publish; flag new ones (HEALTHHUB_DISCOVERY=on)
//   3. drafting   - write drafts for new topics, and revision drafts for articles whose source changed (HEALTHHUB_DRAFT=on)
// Each stage is independent: a failure in one is reported and never stops the others.

const on = (name) => String(process.env[name] || '').toLowerCase() === 'on';
const num = (name, d) => Math.max(0, parseInt(process.env[name] || '', 10) || d);
let last = null;

export const automationConfig = () => ({
  monitor: on('HEALTHHUB_MONITOR'),
  discovery: on('HEALTHHUB_DISCOVERY'),
  drafting: on('HEALTHHUB_DRAFT'),
  ai_key_present: draftingAvailable(),
  ai_provider: draftProvider(),
  auto_publish: autoPublish(),
  drafts_per_run: num('HEALTHHUB_DRAFT_PER_RUN', 200),
  interval_hours: Math.max(parseFloat(process.env.HEALTHHUB_MONITOR_INTERVAL_HOURS || '24') || 24, 1),
});

const guard = async (fn) => { try { return await fn(); } catch (err) { return { error: String(err.message || err).slice(0, 300) }; } };

export const runAutomation = async ({ force = false } = {}) => {
  const cfg = automationConfig();
  const out = { started_at: new Date().toISOString() };
  const monitor = await guard(() => runMonitor());
  out.monitor = monitor;
  if (cfg.discovery || force) out.catalog = await guard(() => syncCatalog());
  if ((cfg.drafting || force) && cfg.ai_key_present) {
    out.new_drafts = await guard(() => draftNewTopics({ max: cfg.drafts_per_run }));
    out.update_drafts = await guard(() => draftChangedArticles({ max: 5 }));
  }
  out.finished_at = new Date().toISOString();
  last = out;
  // Shape the scheduler/status line expects from a monitor run.
  return { finished_at: out.finished_at, checked: monitor.checked ?? 0, changed: monitor.changed ?? 0, errors: monitor.errors ?? 0, automation: out };
};

export const getAutomationStatus = async () => ({ config: automationConfig(), catalog: await getCatalogSummary(), last_run: last });
