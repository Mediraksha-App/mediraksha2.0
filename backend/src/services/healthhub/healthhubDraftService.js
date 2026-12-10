import { pool } from '../../config/db.js';
import { assertPublicUrl, normaliseText } from './healthhubMonitorService.js';
import { createCondition, updateCondition, HealthHubError, SECTION_TYPES, slugify } from './healthhubAdminService.js';

// Phase 5b: automatic drafting.
//
// For a catalog topic nobody has written yet (or an article whose source page changed), this reads the
// source page and asks an AI model (Gemini or Claude) to write an ORIGINAL-wording article from it. The text is checked by
// code before anything is saved, and nothing is ever copied from the source:
//   - the model may only use facts in the page text, and may say the topic is not a condition (it is skipped)
//   - rejected if it contains a dose, a hotline number, a link, or 8 consecutive words from the source
//   - saved as a DRAFT (or, only if HEALTHHUB_AUTO_PUBLISH=on, as a live "not yet reviewed" article)
//   - an update to an already-live article is saved as a pending revision, never applied automatically
// The page text is sent to the AI provider for the single request and is not stored by us.
// Off unless GEMINI_API_KEY or ANTHROPIC_API_KEY is set; the scheduler only drafts when HEALTHHUB_DRAFT=on.

const USER_AGENT = 'MediRakshaHealthHubDrafter/1.0 (content drafting)';
const TIMEOUT_MS = 20000;
const MAX_REDIRECTS = 4;
const MAX_SOURCE_CHARS = 30000;
export const SHINGLE = 8;
const MAX_ATTEMPTS = 3;
const CATEGORIES = ['cardiovascular', 'neurological', 'respiratory', 'digestive', 'endocrine', 'musculoskeletal', 'skin',
  'kidney-urinary', 'eye', 'ent', 'infectious', 'mental-health', 'blood', 'cancer', 'reproductive'];

// Provider: HEALTHHUB_DRAFT_PROVIDER=gemini|anthropic, otherwise whichever key is present (Gemini first).
export const draftProvider = () => {
  const want = String(process.env.HEALTHHUB_DRAFT_PROVIDER || '').toLowerCase();
  if (want === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (want === 'anthropic' && process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (want) return null;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
};
export const draftingAvailable = () => !!draftProvider();
export const autoPublish = () => String(process.env.HEALTHHUB_AUTO_PUBLISH || '').toLowerCase() === 'on';
const model = () => process.env.HEALTHHUB_DRAFT_MODEL || (draftProvider() === 'gemini' ? 'gemini-2.5-flash' : 'claude-sonnet-5-5');
export class RateLimited extends Error {}
// Pacing for free-tier limits. Defaults keep to about 8 requests a minute and 200 topics a day.
const pace = () => Math.max(0, parseInt(process.env.HEALTHHUB_DRAFT_DELAY_MS || '', 10) || 7500);
const dailyMax = () => Math.max(1, parseInt(process.env.HEALTHHUB_DRAFT_DAILY_MAX || '', 10) || 200);
const COOLDOWN_MS = () => Math.max(0, parseInt(process.env.HEALTHHUB_DRAFT_COOLDOWN_MS || '', 10) || 65000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const draftedToday = async () => (await pool.query(
  `SELECT (SELECT COUNT(*) FROM health_source_catalog WHERE last_drafted_at >= date_trunc('day', NOW()))::int AS n`)).rows[0].n;
/** Runs fn; on a rate limit or a temporary provider error, waits a minute and tries once more. */
const withCooldown = async (fn) => {
  try { return await fn(); } catch (err) {
    if (!(err instanceof RateLimited) && !/HTTP 50[023]/.test(String(err.message))) throw err;
    await sleep(COOLDOWN_MS());
    return fn();
  }
};

// ── Fetching the source text ─────────────────────────────────────────────────

const fetchHtml = async (url) => {
  let cur = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(cur);
    const res = await fetch(cur, { redirect: 'manual', headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location'); await res.body?.cancel();
      if (!loc) throw new Error('redirect without a location');
      cur = new URL(loc, cur).toString(); continue;
    }
    if (!res.ok) { await res.body?.cancel(); throw new Error(`HTTP ${res.status}`); }
    const text = await res.text();
    return { html: text.slice(0, 2 * 1024 * 1024), finalUrl: cur };
  }
  throw new Error('too many redirects');
};

/** Reads a page and, for NHS topic pages, its sub-pages (symptoms, causes, treatment...). */
export const readSource = async (url) => {
  const first = await fetchHtml(url);
  let text = normaliseText(first.html);
  if (/nhs\.uk$/.test(new URL(first.finalUrl).hostname)) {
    const base = new URL(first.finalUrl); const dir = base.pathname.replace(/\/(overview\/?)?$/, '/');
    const subs = [...new Set([...first.html.matchAll(/href="([^"#?]+)"/g)].map((m) => m[1])
      .map((h) => { try { return new URL(h, base).toString(); } catch { return null; } })
      .filter((h) => h && h.startsWith(`${base.origin}${dir}`) && h !== first.finalUrl && new URL(h).pathname.split('/').filter(Boolean).length === dir.split('/').filter(Boolean).length + 1))]
      .slice(0, 6);
    for (const s of subs) {
      if (text.length > MAX_SOURCE_CHARS) break;
      try { text += `\n\n${normaliseText((await fetchHtml(s)).html)}`; } catch { /* a missing sub-page is fine */ }
    }
  }
  if (text.length < 300) throw new Error('page has too little readable text');
  return text.slice(0, MAX_SOURCE_CHARS);
};

// ── Model call ───────────────────────────────────────────────────────────────

const SYSTEM = `You write patient-education articles for a health information website, from a source page supplied by the user.
Rules:
- Use ONLY facts stated in the SOURCE TEXT. Never add facts from your own knowledge. If the source does not cover a heading, leave that heading out.
- Write everything in your own words. Never copy sentences or distinctive phrases from the source.
- Never give medicine doses or amounts. You may name medicine types. No personal advice or diagnosis.
- Use neutral wording: say "doctor" instead of GP, and never quote hotline numbers or national services (no 999, 911, 111, A&E, NHS 111). For emergencies write exactly "your local emergency number (112 in India)".
- No links, no markdown headings, no HTML. Paragraphs are separated by a blank line. Bullet points are lines that start with "- ".
- This site serves readers in India. Where the source mentions India or South Asia, keep that context. Do not describe UK, US or other national services, programmes, schedules or guidelines; leave them out. Do not invent India-specific facts.
- If the page is not about a specific disease or health condition, return {"is_condition": false, "reason": "..."}.
Return ONLY a JSON object:
{"is_condition": true, "name": "...", "short_description": "one or two sentences, max 300 characters",
 "category": one of ${JSON.stringify(CATEGORIES)}, "aliases": ["other names stated in the source"],
 "sections": {"overview": "...", "symptoms": "...", "causes": "...", "risk_factors": "...", "types": "...", "diagnosis": "...", "treatment": "...", "complications": "...", "prevention": "...", "when_to_seek_care": "..."}}
"overview" is required and every other section is optional.`;

const userMessage = (title, sourceText, feedback) =>
  `Topic: ${title}

<source_text>
${sourceText}
</source_text>${feedback ? `

Your previous attempt was rejected: ${feedback}. Fix this and return the JSON again.` : ''}`;

const post = async (url, headers, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  if (res.status === 429) { await res.body?.cancel(); throw new RateLimited('AI provider rate limit reached; will retry on the next run'); }
  if (!res.ok) { await res.body?.cancel(); throw new Error(`AI provider returned HTTP ${res.status}`); }
  return res.json();
};

const callModel = async (title, sourceText, feedback) => {
  const content = userMessage(title, sourceText, feedback);
  if (draftProvider() === 'gemini') {
    const base = process.env.HEALTHHUB_GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta';
    const body = await post(`${base}/models/${encodeURIComponent(model())}:generateContent`, { 'x-goog-api-key': process.env.GEMINI_API_KEY }, {
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: content }] }],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 8000, temperature: 0.3 },
    });
    return (body.candidates?.[0]?.content?.parts || []).filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
  }
  const body = await post(process.env.HEALTHHUB_AI_URL || 'https://api.anthropic.com/v1/messages',
    { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    { model: model(), max_tokens: 4500, system: SYSTEM, messages: [{ role: 'user', content }] });
  return (body.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
};

// ── Safety checks on the model output (exported for tests) ───────────────────

const words = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
export const sharedRun = (output, source) => {
  const src = words(source); const set = new Set();
  for (let i = 0; i + SHINGLE <= src.length; i++) set.add(src.slice(i, i + SHINGLE).join(' '));
  const out = words(output);
  for (let i = 0; i + SHINGLE <= out.length; i++) {
    const g = out.slice(i, i + SHINGLE).join(' ');
    if (set.has(g)) return g;
  }
  return null;
};
export const DOSE = /\b\d+(\.\d+)?\s?(mg|mcg|µg|ml|g|iu|units?|tablets?|pills?|capsules?|drops?|puffs?)\b|\bmg\/kg\b|\btwice daily\b|\bthree times a day\b/i;
export const HOTLINE = /\b(999|911|111|112\s*\/|0800|0808|116\s?123|14416)\b|\bNHS\s?111\b|\bA&E\b|\bGP\b/;

export const validateDraft = (d, sourceText) => {
  if (!d || typeof d !== 'object') return 'the answer was not a JSON object';
  if (d.is_condition === false) return null;
  if (typeof d.name !== 'string' || d.name.trim().length < 2 || d.name.length > 200) return 'name is missing or too long';
  if (typeof d.short_description !== 'string' || d.short_description.length < 20 || d.short_description.length > 500) return 'short_description must be 20 to 500 characters';
  if (!CATEGORIES.includes(d.category)) return 'category must be one of the allowed values';
  if (!d.sections || typeof d.sections !== 'object') return 'sections are missing';
  const keys = Object.keys(d.sections).filter((k) => d.sections[k] && String(d.sections[k]).trim());
  if (!keys.includes('overview')) return 'an overview section is required';
  if (keys.length < 3) return 'at least three sections are required';
  const all = [d.name, d.short_description, ...(d.aliases || []), ...keys.map((k) => d.sections[k])].join('\n');
  if (keys.some((k) => !SECTION_TYPES.includes(k))) return 'unknown section name';
  if (DOSE.test(all)) return 'it contains a dose or amount of a medicine';
  if (HOTLINE.test(all)) return 'it contains a hotline number or UK-specific service; use "your local emergency number (112 in India)"';
  if (/https?:\/\/|<[a-z/][^>]*>|^#{1,6}\s/m.test(all)) return 'it contains a link, HTML or markdown heading';
  const run = sharedRun(all, sourceText);
  if (run) return `it repeats the source word for word ("${run}"); rewrite in your own words`;
  return null;
};

const parseJson = (text) => {
  const a = text.indexOf('{'); const b = text.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(text.slice(a, b + 1)); } catch { return null; }
};

/** Asks for a draft, with one corrective retry. Returns {skip} for non-conditions, or {draft}. */
export const generate = async (title, sourceText) => {
  let feedback = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const d = parseJson(await callModel(title, sourceText, feedback));
    const problem = d ? validateDraft(d, sourceText) : 'the answer was not valid JSON';
    if (!problem) return d.is_condition === false ? { skip: String(d.reason || 'Not a specific condition').slice(0, 300) } : { draft: d };
    feedback = problem;
  }
  throw new Error(`draft rejected by safety checks: ${feedback}`.slice(0, 280));
};

// ── Saving ───────────────────────────────────────────────────────────────────

const SOURCE_NAME = { nhs: 'NHS (UK National Health Service)', medlineplus: 'MedlinePlus (U.S. National Library of Medicine)', who: 'World Health Organization (WHO)' };
const SOURCE_SHORT = { nhs: 'NHS', medlineplus: 'MedlinePlus', who: 'WHO' };
const refsFor = async (entries) => {
  const srcs = new Map((await pool.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));
  return entries.map((e) => ({
    source_id: srcs.get(SOURCE_NAME[e.source_key]) ?? null,
    reference_title: e.title, reference_url: e.url, licence_status: 'link_only',
    access_date: new Date().toISOString().slice(0, 10),
    attribution_text: `Further reading: ${SOURCE_SHORT[e.source_key]}. MediRaksha's text is independently written; this is a link, not reproduced content.`,
  }));
};
const sectionsOf = (d) => SECTION_TYPES.filter((k) => d.sections[k] && String(d.sections[k]).trim()).map((k) => ({ section_type: k, content: String(d.sections[k]).trim() }));

const draftTopic = async (entry) => {
  const text = await readSource(entry.url);
  return saveResult(entry, await generate(entry.title, text));
};

/** Saves an already-written draft (e.g. by an editor or an assistant working by hand) after the same safety checks. */
export const submitDraft = async (id, draft, sourceText) => {
  const entry = (await pool.query(`SELECT * FROM health_source_catalog WHERE id = $1`, [id])).rows[0];
  if (!entry) throw new Error('Catalog topic not found');
  if (!['new', 'ignored'].includes(entry.status)) throw new Error('This topic already has an article');
  const problem = validateDraft(draft, sourceText);
  if (problem) throw new Error(`rejected by safety checks: ${problem}`);
  return saveResult(entry, draft.is_condition === false ? { skip: String(draft.reason || 'Not a specific condition').slice(0, 300) } : { draft });
};

const saveResult = async (entry, out) => {
  if (out.skip) {
    await pool.query(`UPDATE health_source_catalog SET status = 'ignored', skip_reason = $2, last_drafted_at = NOW(), draft_error = NULL WHERE id = $1`, [entry.id, out.skip]);
    return { id: entry.id, title: entry.title, result: 'skipped', reason: out.skip };
  }
  const d = out.draft;
  const cat = (await pool.query('SELECT id FROM health_categories WHERE slug = $1', [d.category])).rows[0];
  if (!cat) throw new Error(`category "${d.category}" does not exist`);
  const dup = (await pool.query('SELECT id FROM health_conditions WHERE lower(name) = lower($1) OR slug = $2', [d.name.trim(), slugify(d.name)])).rows[0];
  if (dup) {
    await pool.query(`UPDATE health_source_catalog SET status = 'linked', condition_id = $2 WHERE id = $1`, [entry.id, dup.id]);
    return { id: entry.id, title: entry.title, result: 'linked', condition_id: dup.id };
  }
  const aliases = (d.aliases || []).filter((a) => typeof a === 'string' && a.trim().length > 1 && a.length < 100).slice(0, 8);
  const created = await createCondition({
    name: d.name.trim(), short_description: d.short_description.trim(), category_id: cat.id, content_origin: 'original',
    sections: sectionsOf(d), aliases, references: await refsFor([entry]),
    change_summary: `Drafted automatically from the ${SOURCE_SHORT[entry.source_key]} page; needs editorial review`,
  }, null);
  let status = 'draft';
  if (autoPublish()) {
    await pool.query(`UPDATE health_conditions SET status = 'published', published_at = NOW() WHERE id = $1 AND status = 'draft'`, [created.id]);
    status = 'published';
  }
  await pool.query(`UPDATE health_source_catalog SET status = 'drafted', condition_id = $2, last_drafted_at = NOW(), draft_error = NULL WHERE id = $1`, [entry.id, created.id]);
  return { id: entry.id, title: entry.title, result: status, condition_id: created.id };
};

const recordFailure = (entry, err) => pool.query(
  `UPDATE health_source_catalog SET draft_attempts = draft_attempts + 1, draft_error = $2, last_drafted_at = NOW() WHERE id = $1`,
  [entry.id, String(err.message || err).slice(0, 300)]);

/** Drafts one catalog topic (used by the admin button). */
export const draftCatalogEntry = async (id) => {
  if (!draftingAvailable()) throw new HealthHubError(503, 'Automatic drafting is not configured (set GEMINI_API_KEY or ANTHROPIC_API_KEY).');
  const entry = (await pool.query(`SELECT * FROM health_source_catalog WHERE id = $1`, [id])).rows[0];
  if (!entry) throw new HealthHubError(404, 'Catalog topic not found');
  if (!['new', 'ignored'].includes(entry.status)) throw new HealthHubError(409, 'This topic already has an article');
  try { return await draftTopic(entry); } catch (err) { if (err instanceof RateLimited) throw new HealthHubError(429, err.message); await recordFailure(entry, err); throw new HealthHubError(502, `Could not draft this topic: ${err.message}`.slice(0, 300)); }
};

/** Drafts up to `max` new topics. Failures are recorded and retried on later runs (3 attempts). */
export const draftNewTopics = async ({ max = 10, delayMs = pace() } = {}) => {
  if (!draftingAvailable()) return { skipped: 'no AI key (GEMINI_API_KEY or ANTHROPIC_API_KEY)', results: [] };
  const room = dailyMax() - await draftedToday();
  if (room <= 0) return { skipped: `daily limit of ${dailyMax()} topics reached; continues tomorrow`, results: [] };
  const { rows } = await pool.query(
    `SELECT * FROM health_source_catalog WHERE status = 'new' AND draft_attempts < $1
     ORDER BY (source_key = 'who') DESC, (source_key = 'nhs') DESC, draft_attempts, title LIMIT $2`, [MAX_ATTEMPTS, Math.min(max, room)]);
  const results = [];
  for (const e of rows) {
    try { results.push(await withCooldown(() => draftTopic(e))); } catch (err) {
      if (err instanceof RateLimited) { results.push({ id: e.id, title: e.title, result: 'rate_limited' }); break; }
      await recordFailure(e, err); results.push({ id: e.id, title: e.title, result: 'failed', error: String(err.message).slice(0, 200) }); }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return { results };
};

/** For articles with an open "source changed" task and no pending revision, drafts an updated version as a pending revision. */
export const draftChangedArticles = async ({ max = 5, delayMs = pace() } = {}) => {
  if (!draftingAvailable()) return { skipped: 'no AI key (GEMINI_API_KEY or ANTHROPIC_API_KEY)', results: [] };
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (c.id) c.id, c.name, t.id AS task_id, t.source_id, t.details
     FROM health_content_review_tasks t JOIN health_conditions c ON c.id = t.condition_id
     WHERE t.status = 'open' AND t.task_type = 'source_changed' AND c.status IN ('published','needs_update')
       AND NOT (t.details ? 'auto_revision_drafted')
       AND NOT EXISTS (SELECT 1 FROM health_content_revisions r WHERE r.condition_id = c.id)
     ORDER BY c.id, t.created_at LIMIT $1`, [max]);
  const results = [];
  for (const a of rows) {
    try {
      const url = a.details?.url;
      if (!url) throw new Error('task has no source url');
      const text = await readSource(url);
      const out = await withCooldown(() => generate(a.name, text));
      if (out.skip) throw new Error(`source no longer looks like a condition page: ${out.skip}`);
      const d = out.draft;
      await updateCondition(a.id, {
        short_description: d.short_description.trim(), sections: sectionsOf(d),
        change_summary: 'Drafted automatically after the source page changed; compare with the live text before approving',
      }, null);
      await pool.query(`UPDATE health_content_review_tasks SET details = details || '{"auto_revision_drafted": true}'::jsonb WHERE id = $1`, [a.task_id]);
      results.push({ condition_id: a.id, name: a.name, result: 'revision_drafted' });
    } catch (err) {
      if (err instanceof RateLimited) { results.push({ condition_id: a.id, name: a.name, result: 'rate_limited' }); break; }
      await pool.query(`UPDATE health_content_review_tasks SET details = details || jsonb_build_object('auto_revision_drafted', true, 'auto_revision_error', $2::text) WHERE id = $1`, [a.task_id, String(err.message).slice(0, 200)]);
      results.push({ condition_id: a.id, name: a.name, result: 'failed', error: String(err.message).slice(0, 200) });
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return { results };
};
