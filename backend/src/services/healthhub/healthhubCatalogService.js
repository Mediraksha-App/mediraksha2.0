import { pool } from '../../config/db.js';
import { assertPublicUrl } from './healthhubMonitorService.js';
import { clampPage } from './healthhubService.js';
import { HealthHubError } from './healthhubAdminService.js';

// Phase 5a: source discovery.
//
// Keeps health_source_catalog in step with what the approved sources publish:
//   - NHS: the A-Z list at https://www.nhs.uk/conditions/ (plus the mental health conditions list)
//   - MedlinePlus: the official health topics XML file published at https://medlineplus.gov/xml.html
// Only titles, links, group names and status are stored. No page text is stored or copied.
// A topic is linked to an existing article when it is cited by it, or shares its slug, name or alias,
// so topics we already cover are never drafted twice. Anything else stays 'new' until it is drafted or
// an editor ignores it. Topics that disappear from a source are marked 'removed', never deleted.

const USER_AGENT = 'MediRakshaHealthHubDiscovery/1.0 (topic list refresh)';
const TIMEOUT_MS = 60000;
const NHS_BASE = 'https://www.nhs.uk';
const WHO_NAME = 'World Health Organization (WHO)';
const NHS_NAME = 'NHS (UK National Health Service)';
const ML_NAME = 'MedlinePlus (U.S. National Library of Medicine)';
const LOCK_KEY = 74120302;
const MAX_ML_BYTES = 80 * 1024 * 1024;

// MedlinePlus groups that contain conditions. Topics only in other groups (tests, lifestyle, health system,
// symptoms, food, safety) are not offered for drafting.
const ML_CONDITION_GROUPS = new Set([
  'Infections', 'Cancers', 'Digestive System', 'Brain and Nerves', 'Blood, Heart and Circulation',
  'Lungs and Breathing', 'Skin, Hair and Nails', 'Ear, Nose and Throat', 'Eyes and Vision',
  'Bones, Joints and Muscles', 'Kidneys and Urinary System', 'Endocrine System', 'Immune System',
  'Mental Health and Behavior', 'Female Reproductive System', 'Male Reproductive System', 'Metabolic Problems',
  'Genetics/Birth Defects', 'Diabetes Mellitus', 'Mouth and Teeth', 'Substance Use and Disorders',
]);

let running = false;

const decode = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(?:0?39|x27);/gi, "'").replace(/&#x2019;|&rsquo;/gi, '’').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const clean = (s) => decode(String(s || '')).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export const normName = (s) => clean(s).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
export const normUrl = (u) => {
  try {
    const x = new URL(u);
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/(overview|)\/?$/, '').replace(/\/$/, '')).toLowerCase();
  } catch { return String(u || '').toLowerCase(); }
};

const get = async (url, maxBytes) => {
  await assertPublicUrl(url);
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) { await res.body?.cancel(); throw new Error(`HTTP ${res.status} for ${url}`); }
  const reader = res.body.getReader(); const chunks = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > maxBytes) { await reader.cancel(); throw new Error('source file is larger than expected'); }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
};

// ── Parsers (exported for tests) ─────────────────────────────────────────────

export const parseNhsList = (html) => {
  const out = new Map();
  const re = /<a[^>]*href="(?:https:\/\/www\.nhs\.uk)?\/((?:mental-health\/)?conditions)\/([a-z0-9-]+)\/?"[^>]*>([^<]{2,200})<\/a>/gi;
  for (const m of html.matchAll(re)) {
    const area = m[1]; const slug = m[2].toLowerCase(); const title = clean(m[3]);
    if (!title || /^(home|conditions|mental health|back to top|skip)/i.test(title)) continue;
    const key = `${area}/${slug}`;
    if (out.has(key)) continue;
    out.set(key, {
      source_key: 'nhs', external_id: key, title,
      url: `${NHS_BASE}/${area}/${slug}/`,
      aliases: [], topic_groups: [],
    });
  }
  return [...out.values()];
};

export const parseWhoList = (html) => {
  const out = new Map();
  for (const m of html.matchAll(/<a[^>]*href="(?:https:\/\/www\.who\.int)?\/news-room\/fact-sheets\/detail\/([a-z0-9-]+)\/?"[^>]*>([^<]{2,200})<\/a>/gi)) {
    const slug = m[1].toLowerCase(); const title = clean(m[2]);
    if (!title || out.has(slug)) continue;
    out.set(slug, { source_key: 'who', external_id: slug, title, url: `https://www.who.int/news-room/fact-sheets/detail/${slug}`, aliases: [], topic_groups: [] });
  }
  return [...out.values()];
};

export const parseMedlineTopics = (xml) => {
  const out = [];
  for (const block of xml.split('<health-topic ').slice(1)) {
    const head = block.slice(0, block.indexOf('>'));
    if (!/language="English"/.test(head)) continue;
    const title = clean((head.match(/title="([^"]*)"/) || [])[1]);
    const url = (head.match(/url="([^"]*)"/) || [])[1];
    if (!title || !url) continue;
    const groups = [...block.matchAll(/<group [^>]*>([^<]*)<\/group>/g)].map((g) => clean(g[1]));
    if (!groups.some((g) => ML_CONDITION_GROUPS.has(g))) continue;
    const aliases = [...block.matchAll(/<also-called>([^<]*)<\/also-called>/g)].map((a) => clean(a[1])).filter(Boolean).slice(0, 12);
    out.push({
      source_key: 'medlineplus', external_id: (url.match(/\/([a-z0-9]+)\.html$/i) || [])[1] || normName(title), title, url,
      aliases, topic_groups: groups.filter((g) => ML_CONDITION_GROUPS.has(g)).slice(0, 6),
    });
  }
  return out;
};

// ── Discovery ────────────────────────────────────────────────────────────────

const discoverNhs = async () => {
  const pages = await Promise.all([
    get(`${NHS_BASE}/conditions/`, 5 * 1024 * 1024),
    get(`${NHS_BASE}/mental-health/conditions/`, 5 * 1024 * 1024).catch(() => ''),
  ]);
  const items = new Map();
  for (const t of pages.flatMap((p) => parseNhsList(p))) items.set(t.external_id, t);
  // The index page repeats each topic in A-Z order; 'conditions' itself is not a topic.
  items.delete('conditions/conditions');
  return [...items.values()];
};

const discoverWho = async () => parseWhoList(await get('https://www.who.int/news-room/fact-sheets', 5 * 1024 * 1024));

const discoverMedline = async () => {
  const index = await get('https://medlineplus.gov/xml.html', 2 * 1024 * 1024);
  const file = (index.match(/https:\/\/medlineplus\.gov\/xml\/mplus_topics_\d{4}-\d{2}-\d{2}\.xml/) || [])[0];
  if (!file) throw new Error('could not find the MedlinePlus topics file link');
  return parseMedlineTopics(await get(file, MAX_ML_BYTES));
};

const sourceIds = async (db) =>
  Object.fromEntries((await db.query('SELECT id, name FROM health_sources WHERE name = ANY($1)', [[NHS_NAME, ML_NAME, WHO_NAME]])).rows.map((r) => [r.name, r.id]));

// Links catalog topics to the articles we already have.
const linkExisting = async (db) => {
  const conds = (await db.query(`SELECT c.id, c.slug, c.name,
      COALESCE((SELECT array_agg(alias) FROM health_condition_aliases a WHERE a.condition_id = c.id), '{}') AS aliases
    FROM health_conditions c WHERE c.status <> 'archived'`)).rows;
  const refs = (await db.query('SELECT condition_id, reference_url FROM health_condition_references')).rows;
  const byUrl = new Map(refs.map((r) => [normUrl(r.reference_url), r.condition_id]));
  const byName = new Map();
  for (const c of conds) {
    for (const n of [c.name, c.slug.replace(/-/g, ' '), ...c.aliases]) {
      const k = normName(n); if (k && !byName.has(k)) byName.set(k, c.id);
    }
  }
  const open = (await db.query(`SELECT id, source_key, external_id, title, url, aliases FROM health_source_catalog
                                WHERE status IN ('new','removed') OR (status = 'linked' AND condition_id IS NULL)`)).rows;
  let linked = 0;
  for (const e of open) {
    const slug = e.external_id.split('/').pop();
    const id = byUrl.get(normUrl(e.url)) ?? byName.get(normName(e.title)) ?? byName.get(normName(slug.replace(/-/g, ' ')))
      ?? e.aliases.map((a) => byName.get(normName(a))).find(Boolean);
    if (!id) continue;
    await db.query(`UPDATE health_source_catalog SET status = 'linked', condition_id = $1, skip_reason = NULL WHERE id = $2`, [id, e.id]);
    linked++;
  }
  return linked;
};

/** Refreshes the catalog from the sources. Safe to run repeatedly; one run at a time. */
export const syncCatalog = async () => {
  if (running) throw new HealthHubError(409, 'A catalog sync is already running');
  running = true;
  const client = await pool.connect();
  const started = new Date();
  try {
    const { rows } = await client.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY]);
    if (!rows[0].ok) throw new HealthHubError(409, 'A catalog sync is already running');
    const ids = await sourceIds(client);
    const result = { started_at: started.toISOString(), sources: {}, new_topics: 0, linked: 0, removed: 0 };
    for (const [key, name, discover] of [['who', WHO_NAME, discoverWho], ['nhs', NHS_NAME, discoverNhs], ['medlineplus', ML_NAME, discoverMedline]]) {
      const s = { found: 0, added: 0, error: null };
      result.sources[key] = s;
      let items;
      try { items = await discover(); } catch (err) { s.error = String(err.message).slice(0, 200); continue; } // never drop topics on a failed fetch
      s.found = items.length;
      if (items.length < 20) { s.error = 'source returned suspiciously few topics; catalog left unchanged'; continue; }
      await client.query('BEGIN');
      try {
        for (const t of items) {
          const r = await client.query(
            `INSERT INTO health_source_catalog (source_key, source_id, external_id, title, url, aliases, topic_groups)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             ON CONFLICT (source_key, external_id) DO UPDATE SET
               title = EXCLUDED.title, url = EXCLUDED.url, aliases = EXCLUDED.aliases, topic_groups = EXCLUDED.topic_groups,
               last_seen_at = NOW(), source_id = COALESCE(EXCLUDED.source_id, health_source_catalog.source_id),
               status = CASE WHEN health_source_catalog.status = 'removed' THEN 'new' ELSE health_source_catalog.status END
             RETURNING (xmax = 0) AS inserted`,
            [key, ids[name] ?? null, t.external_id, t.title.slice(0, 300), t.url.slice(0, 600), t.aliases, t.topic_groups]);
          if (r.rows[0].inserted) s.added++;
        }
        const gone = await client.query(
          `UPDATE health_source_catalog SET status = 'removed'
           WHERE source_key = $1 AND last_seen_at < $2 AND status IN ('new','linked','drafted')`, [key, started]);
        result.removed += gone.rowCount;
        await client.query('COMMIT');
      } catch (err) { await client.query('ROLLBACK'); s.error = String(err.message).slice(0, 200); }
      result.new_topics += s.added;
    }
    result.linked = await linkExisting(client);
    result.finished_at = new Date().toISOString();
    return result;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
    client.release();
    running = false;
  }
};

// ── Reading and editor actions ───────────────────────────────────────────────

export const getCatalogSummary = async () => {
  const { rows } = await pool.query(`SELECT source_key, status, COUNT(*)::int AS n FROM health_source_catalog GROUP BY 1, 2`);
  const last = (await pool.query('SELECT MAX(last_seen_at) AS at FROM health_source_catalog')).rows[0].at;
  const by = {};
  for (const r of rows) { by[r.source_key] ??= {}; by[r.source_key][r.status] = r.n; }
  return { by_source: by, last_synced_at: last };
};

export const listCatalog = async ({ status = 'new', source, q, page, limit } = {}) => {
  const { page: p, limit: l, offset } = clampPage(page, limit, 50);
  const where = []; const params = [];
  if (status && status !== 'all') { params.push(status); where.push(`s.status = $${params.length}`); }
  if (['nhs', 'medlineplus', 'who'].includes(source)) { params.push(source); where.push(`s.source_key = $${params.length}`); }
  if (q) { params.push(`%${String(q).slice(0, 80).replace(/[%_\\]/g, '\\$&')}%`); where.push(`s.title ILIKE $${params.length}`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (await pool.query(`SELECT COUNT(*)::int n FROM health_source_catalog s ${w}`, params)).rows[0].n;
  const { rows } = await pool.query(
    `SELECT s.id, s.source_key, s.title, s.url, s.status, s.condition_id, c.name AS condition_name, s.topic_groups,
            s.skip_reason, s.draft_attempts, s.draft_error, s.first_seen_at, s.last_drafted_at
     FROM health_source_catalog s LEFT JOIN health_conditions c ON c.id = s.condition_id ${w}
     ORDER BY s.title LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, l, offset]);
  return { items: rows, pagination: { page: p, limit: l, total, totalPages: Math.ceil(total / l) } };
};

export const setCatalogStatus = async (id, action, reason) => {
  const to = action === 'ignore' ? 'ignored' : 'new';
  const { rows } = await pool.query(
    `UPDATE health_source_catalog SET status = $2, skip_reason = $3, draft_attempts = CASE WHEN $2 = 'new' THEN 0 ELSE draft_attempts END,
            draft_error = CASE WHEN $2 = 'new' THEN NULL ELSE draft_error END
     WHERE id = $1 AND status IN ('new','ignored') RETURNING id, status`,
    [id, to, action === 'ignore' ? String(reason || 'Ignored by an editor').slice(0, 300) : null]);
  if (!rows[0]) throw new HealthHubError(409, 'Only topics that are new or ignored can be changed this way');
  return rows[0];
};
