import crypto from 'crypto';
import dns from 'dns/promises';
import net from 'net';
import { pool } from '../../config/db.js';
import { clampPage } from './healthhubService.js';
import { HealthHubError } from './healthhubAdminService.js';

// Phase 3: source monitoring and update checks.
//
// What this does: periodically requests the exact pages our articles cite and
// compares a fingerprint of each page with the previous check. When a page has
// changed, every live article citing it gets an open review task.
// What it never does: store or copy page text, edit articles, or unpublish
// anything. A human decides what a source change means for an article.

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 3;
const USER_AGENT = 'MediRakshaHealthHubSourceMonitor/1.0 (content freshness check)';
const LIVE = ['published', 'needs_update'];
const LOCK_KEY = 74120301; // pg advisory lock id: one monitor run at a time across processes

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// ── Safe fetching ────────────────────────────────────────────────────────────

const isPrivateIp = (ip) => {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
};

/** Rejects non-http(s) URLs and hosts that resolve to private or loopback addresses. */
export const assertPublicUrl = async (raw) => {
  let u;
  try { u = new URL(raw); } catch { throw new Error('invalid URL'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('only http(s) URLs are checked');
  if (u.username || u.password) throw new Error('URLs with credentials are not checked');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('host is not a public address');
  return u;
};

/** Reduces a page to its visible text so markup, scripts and styling noise do not look like changes. */
export const normaliseText = (html) =>
  html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const fingerprint = (text) => crypto.createHash('sha256').update(text).digest('hex');

const readCapped = async (res) => {
  const reader = res.body.getReader();
  const chunks = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error('page is larger than the 2 MB check limit'); }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
};

/** One check of one URL. Returns { http_status, content_hash, etag, last_modified, not_modified }. Throws on failure. */
export const fetchFingerprint = async (url, prev = {}) => {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(current);
    const headers = { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5' };
    if (hop === 0 && prev.etag) headers['If-None-Match'] = prev.etag;
    if (hop === 0 && prev.last_modified) headers['If-Modified-Since'] = prev.last_modified;
    const res = await fetch(current, { redirect: 'manual', headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location');
      await res.body?.cancel();
      if (!loc) throw new Error('redirect without a location');
      current = new URL(loc, current).toString();
      continue;
    }
    if (res.status === 304) {
      await res.body?.cancel();
      return { http_status: 304, content_hash: prev.content_hash ?? null, etag: prev.etag ?? null, last_modified: prev.last_modified ?? null, not_modified: true };
    }
    if (!res.ok) { await res.body?.cancel(); throw new Error(`HTTP ${res.status}`); }
    const type = res.headers.get('content-type') || '';
    if (!/^(text\/|application\/(xhtml\+xml|xml|json))/i.test(type)) { await res.body?.cancel(); throw new Error(`unsupported content type "${type.slice(0, 60)}"`); }
    const text = normaliseText(await readCapped(res));
    if (text.length < 20) throw new Error('page has no readable text');
    return {
      http_status: res.status, content_hash: fingerprint(text), not_modified: false,
      etag: str(res.headers.get('etag') || '', 300) || null, last_modified: str(res.headers.get('last-modified') || '', 100) || null,
    };
  }
  throw new Error('too many redirects');
};

// ── Recording checks and raising review tasks ────────────────────────────────

/** Opens one task per live article citing `url`; returns how many were newly created. */
const raiseSourceChangeTasks = async (db, sourceId, url, sourceName) => {
  const { rowCount } = await db.query(
    `INSERT INTO health_content_review_tasks (condition_id, source_id, task_type, reason, details)
     SELECT DISTINCT c.id, $1::int, 'source_changed', $2::text, $3::jsonb
       FROM health_condition_references r
       JOIN health_conditions c ON c.id = r.condition_id
      WHERE r.reference_url = $4 AND c.status = ANY($5)
     ON CONFLICT (condition_id, task_type, COALESCE(source_id, 0)) WHERE status = 'open' DO NOTHING`,
    [sourceId, `A cited page from ${sourceName} has changed since it was last checked. Review this article against it.`,
     JSON.stringify({ url }), url, LIVE]);
  return rowCount;
};

const checkOne = async (target) => {
  const { source_id, source_name, url } = target;
  const prev = (await pool.query(
    `SELECT content_hash, etag, last_modified FROM health_source_update_checks
      WHERE url = $1 AND status <> 'error' AND content_hash IS NOT NULL ORDER BY id DESC LIMIT 1`, [url])).rows[0];
  let result;
  try {
    const r = await fetchFingerprint(url, prev);
    const status = !prev ? 'baseline' : r.content_hash === prev.content_hash ? 'unchanged' : 'changed';
    result = { ...r, status, error: null };
  } catch (err) {
    result = { status: 'error', http_status: null, content_hash: null, etag: null, last_modified: null, error: str(err.message || String(err), 500) };
  }
  await pool.query(
    `INSERT INTO health_source_update_checks (source_id, url, status, http_status, content_hash, etag, last_modified, error)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [source_id, url, result.status, result.http_status, result.content_hash, result.etag, result.last_modified, result.error]);
  let tasks = 0;
  if (result.status === 'changed') tasks = await raiseSourceChangeTasks(pool, source_id, url, source_name);
  return { url, source: source_name, status: result.status, error: result.error, tasks_created: tasks };
};

// ── Runs ─────────────────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Every distinct page cited by a live article whose source allows monitoring, least recently checked first. */
export const listMonitorTargets = async (limit = 100) =>
  (await pool.query(
    `SELECT s.id AS source_id, s.name AS source_name, r.reference_url AS url, MAX(k.checked_at) AS last_checked
       FROM health_condition_references r
       JOIN health_conditions c ON c.id = r.condition_id AND c.status = ANY($1)
       JOIN health_sources s ON s.id = r.source_id AND s.is_active AND s.reuse_permission_status <> 'denied'
       LEFT JOIN health_source_update_checks k ON k.url = r.reference_url
      GROUP BY s.id, s.name, r.reference_url
      ORDER BY MAX(k.checked_at) NULLS FIRST, r.reference_url
      LIMIT $2`, [LIVE, limit])).rows;

/** Opens "review due" tasks for live articles whose scheduled review date has passed. */
export const raiseReviewDueTasks = async () => {
  const { rowCount } = await pool.query(
    `INSERT INTO health_content_review_tasks (condition_id, task_type, reason, details)
     SELECT c.id, 'review_due', 'Scheduled review date has passed.', jsonb_build_object('due', c.next_review_due_at)
       FROM health_conditions c
      WHERE c.status = 'published' AND c.next_review_due_at IS NOT NULL AND c.next_review_due_at < NOW()
     ON CONFLICT (condition_id, task_type, COALESCE(source_id, 0)) WHERE status = 'open' DO NOTHING`);
  return rowCount;
};

let running = false;

/** Runs one full monitoring pass. Only one pass runs at a time, even across several server processes. */
export const runMonitor = async ({ max, delayMs = 750 } = {}) => {
  if (running) throw new HealthHubError(409, 'A monitoring run is already in progress');
  const limit = Math.min(Math.max(parseInt(max ?? process.env.HEALTHHUB_MONITOR_MAX_URLS ?? '100', 10) || 100, 1), 500);
  running = true;
  const lock = await pool.connect();
  try {
    const got = (await lock.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY])).rows[0].ok;
    if (!got) throw new HealthHubError(409, 'A monitoring run is already in progress');
    const started = new Date();
    const targets = await listMonitorTargets(limit);
    const results = [];
    for (const [i, t] of targets.entries()) {
      if (i) await sleep(delayMs);
      results.push(await checkOne(t));
    }
    const review_due_tasks = await raiseReviewDueTasks();
    const count = (s) => results.filter((r) => r.status === s).length;
    return {
      started_at: started, finished_at: new Date(), checked: results.length,
      baseline: count('baseline'), unchanged: count('unchanged'), changed: count('changed'), errors: count('error'),
      tasks_created: results.reduce((n, r) => n + r.tasks_created, 0) + review_due_tasks,
      results,
    };
  } finally {
    try { await lock.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]); } catch { /* connection is released below */ }
    lock.release();
    running = false;
  }
};

// ── Reads for the editorial UI ───────────────────────────────────────────────

/** Latest result per monitored page plus per-source totals. */
export const getMonitorStatus = async () => {
  const pages = (await pool.query(
    `SELECT DISTINCT ON (k.url) k.url, k.source_id, s.name AS source_name, k.status, k.http_status, k.error, k.checked_at,
            (SELECT COUNT(*)::int FROM health_condition_references r JOIN health_conditions c ON c.id = r.condition_id
              WHERE r.reference_url = k.url AND c.status = ANY($1)) AS articles
       FROM health_source_update_checks k JOIN health_sources s ON s.id = k.source_id
      ORDER BY k.url, k.id DESC`, [LIVE])).rows
    .sort((a, b) => new Date(b.checked_at) - new Date(a.checked_at));
  const lastRun = (await pool.query('SELECT MAX(checked_at) AS at FROM health_source_update_checks')).rows[0].at;
  const sources = (await pool.query(
    `SELECT s.id, s.name, s.is_active, s.reuse_permission_status,
            (SELECT COUNT(DISTINCT r.reference_url)::int FROM health_condition_references r JOIN health_conditions c ON c.id = r.condition_id
              WHERE r.source_id = s.id AND c.status = ANY($1)) AS pages
       FROM health_sources s ORDER BY s.name`, [LIVE])).rows;
  return {
    scheduler: schedulerInfo(), last_check_at: lastRun,
    sources: sources.map((s) => ({
      ...s, monitored: s.is_active && s.reuse_permission_status !== 'denied',
      last_checked: pages.filter((p) => p.source_id === s.id)[0]?.checked_at ?? null,
      errors: pages.filter((p) => p.source_id === s.id && p.status === 'error').length,
      changed: pages.filter((p) => p.source_id === s.id && p.status === 'changed').length,
    })),
    pages: pages.slice(0, 200),
  };
};

// ── Review tasks ─────────────────────────────────────────────────────────────

export const listTasks = async ({ status = 'open', page, limit, conditionId } = {}) => {
  const pg = clampPage(page, limit);
  const where = []; const params = [];
  if (['open', 'done', 'dismissed'].includes(status)) { params.push(status); where.push(`t.status = $${params.length}`); }
  if (conditionId) { params.push(conditionId); where.push(`t.condition_id = $${params.length}`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const items = await pool.query(
    `SELECT t.*, c.name AS condition_name, c.slug AS condition_slug, c.status AS condition_status, s.name AS source_name
       FROM health_content_review_tasks t
       JOIN health_conditions c ON c.id = t.condition_id
       LEFT JOIN health_sources s ON s.id = t.source_id
       ${w} ORDER BY t.created_at DESC LIMIT ${pg.limit} OFFSET ${pg.offset}`, params);
  const cnt = await pool.query(`SELECT COUNT(*)::int AS total FROM health_content_review_tasks t ${w}`, params);
  const open = await pool.query(`SELECT COUNT(*)::int AS n FROM health_content_review_tasks WHERE status = 'open'`);
  const total = cnt.rows[0].total;
  return {
    items: items.rows, open_count: open.rows[0].n,
    pagination: { page: pg.page, limit: pg.limit, total, totalPages: Math.max(1, Math.ceil(total / pg.limit)) },
  };
};

export const createManualTask = async (conditionId, reason, actorId) => {
  if (str(reason, 500).length < 5) throw new HealthHubError(400, 'A reason of at least 5 characters is required');
  const exists = await pool.query('SELECT 1 FROM health_conditions WHERE id = $1', [conditionId]);
  if (!exists.rowCount) throw new HealthHubError(404, 'Condition not found');
  const { rows } = await pool.query(
    `INSERT INTO health_content_review_tasks (condition_id, task_type, reason, created_by) VALUES ($1,'manual',$2,$3)
     ON CONFLICT (condition_id, task_type, COALESCE(source_id, 0)) WHERE status = 'open' DO NOTHING RETURNING *`,
    [conditionId, str(reason, 500), actorId]);
  if (!rows[0]) throw new HealthHubError(409, 'This article already has an open manual task');
  return rows[0];
};

/** Closes a task. "done" means the article was reviewed against the change; "dismissed" means no action was needed. */
export const resolveTask = async (id, resolution, actorId, note) => {
  if (!['done', 'dismissed'].includes(resolution)) throw new HealthHubError(400, 'resolution must be "done" or "dismissed"');
  if (str(note, 500).length < 5) throw new HealthHubError(400, 'A note of at least 5 characters explaining the outcome is required');
  const { rows } = await pool.query(
    `UPDATE health_content_review_tasks SET status = $2, resolved_by = $3, resolved_at = NOW(), resolution_note = $4
      WHERE id = $1 AND status = 'open' RETURNING *`, [id, resolution, actorId, str(note, 500)]);
  if (!rows[0]) {
    const exists = await pool.query('SELECT status FROM health_content_review_tasks WHERE id = $1', [id]);
    throw new HealthHubError(exists.rowCount ? 409 : 404, exists.rowCount ? `Task is already ${exists.rows[0].status}` : 'Task not found');
  }
  await pool.query('INSERT INTO health_content_audit_logs (condition_id, actor_id, action, metadata) VALUES ($1,$2,$3,$4)',
    [rows[0].condition_id, actorId, `task:${resolution}`, JSON.stringify({ task_id: id, type: rows[0].task_type, note: str(note, 500) })]);
  return rows[0];
};

// ── Scheduler ────────────────────────────────────────────────────────────────

let timer = null;
let lastScheduled = null;
const intervalMs = () => Math.max(parseFloat(process.env.HEALTHHUB_MONITOR_INTERVAL_HOURS || '24') || 24, 1) * 3600 * 1000;
const schedulerInfo = () => ({ enabled: !!timer, interval_hours: intervalMs() / 3600000, last_scheduled_run: lastScheduled });

/**
 * Starts the periodic check when HEALTHHUB_MONITOR=on. Off by default so a
 * development or test server never makes outbound requests on its own.
 */
export const startMonitorScheduler = (job = runMonitor) => {
  if (timer || String(process.env.HEALTHHUB_MONITOR || '').toLowerCase() !== 'on') return false;
  const tick = async () => {
    try {
      lastScheduled = await job().then((r) => ({ at: r.finished_at, checked: r.checked, changed: r.changed, errors: r.errors }));
    } catch (err) {
      if (err.status !== 409) console.error('HealthHub monitor run failed:', err.message);
    }
  };
  timer = setInterval(tick, intervalMs());
  timer.unref();
  setTimeout(tick, 5 * 60 * 1000).unref(); // first pass shortly after startup, not during it
  console.log(`HealthHub source monitor on (every ${intervalMs() / 3600000}h).`);
  return true;
};
