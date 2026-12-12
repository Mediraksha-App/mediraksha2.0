import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pool } from '../../../config/db.js';
import { readSource } from '../healthhubDraftService.js';
import { assertPublicUrl } from '../healthhubMonitorService.js';
import { normUrl } from '../healthhubCatalogService.js';
import { PATHS, SETTINGS, hostOf, isAuthoritative, isReviewedExtra, orgOf } from './config.js';
import { atomicWrite, readJson } from './state.js';
import { todayIso } from './text.js';

// Collects the authoritative pages used for one article. Only registered, authoritative pages are read: the pages
// the article already cites plus catalog topics linked to it. Page text is held in memory for the model request and
// kept in a git-ignored local cache (so a resumed run does not fetch again); it is never written into articles.

const CACHE_TTL_MS = 7 * 86400000;
let fetcher = readSource;
export const setFetcher = (fn) => { fetcher = fn || readSource; };

const cacheFile = (url) => path.join(PATHS.cache, `${crypto.createHash('sha1').update(normUrl(url)).digest('hex')}.json`);
export const fetchCached = async (url) => {
  const f = cacheFile(url);
  const c = readJson(f);
  if (c && Date.now() - c.fetched_at < CACHE_TTL_MS) return c.text;
  const text = await fetcher(url);
  atomicWrite(f, JSON.stringify({ url, fetched_at: Date.now(), text }));
  return text;
};

/** Candidate pages for a condition, best first: authoritative, one per organisation before a second from the same one. */
export const candidateSources = async (conditionId, slug) => {
  const refs = (await pool.query(
    `SELECT reference_title AS title, reference_url AS url, publication_date FROM health_condition_references WHERE condition_id = $1 ORDER BY display_order, id`, [conditionId])).rows;
  const cat = (await pool.query(
    `SELECT title, url FROM health_source_catalog WHERE condition_id = $1 AND status <> 'removed'`, [conditionId])).rows;
  const supplemental = readJson(PATHS.sourceCandidates)?.[slug] || [];
  const seen = new Set(); const all = [];
  const supplementalUrls = new Set(supplemental.filter((c) => typeof c?.url === 'string').map((c) => normUrl(c.url)));
  for (const c of [...refs, ...cat, ...supplemental]) {
    if (!c || typeof c.url !== 'string' || typeof c.title !== 'string') continue;
    const k = normUrl(c.url);
    if (seen.has(k) || !/^https?:/.test(c.url)) continue;
    // A reviewed non-authoritative host is accepted only when the page was listed explicitly in source-candidates.json.
    const reviewed = !isAuthoritative(c.url) && isReviewedExtra(c.url) && supplementalUrls.has(k);
    seen.add(k); all.push({ title: c.title, url: c.url, publication_date: c.publication_date || null, authoritative: isAuthoritative(c.url), reviewed, org: orgOf(c.url) });
  }
  const orgs = new Map();
  // Authoritative pages first; explicitly reviewed extra pages only after them.
  const ranked = [...all.filter((c) => c.authoritative), ...all.filter((c) => c.reviewed)].sort((a, b) => (orgs.get(a.org) || 0) - (orgs.get(b.org) || 0))
    .map((c) => { orgs.set(c.org, (orgs.get(c.org) || 0) + 1); return { ...c, rank: orgs.get(c.org) }; })
    .sort((a, b) => a.rank - b.rank);
  return ranked;
};

// ── Automatic second-source discovery ─────────────────────────────────────────
// When fewer than SETTINGS.minSources pages can be read, look for an official page from a DIFFERENT organisation
// instead of stopping for manual review. Only pages on the authoritative host list are ever used, each must be
// readable and clearly about the condition, and what is found is saved to source-candidates.json so the choice is
// visible, reviewable and repeatable (a resumed run uses the same page).

const TAIL = /\s+(infections?|diseases?|disorders?|illness(es)?|syndrome)$/;
const dashed = (s) => String(s).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
/** The names a page about this condition would use: the full name, each "A and B" part, and each without a trailing "disease". */
const namePhrases = (name) => {
  const base = String(name).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim();
  const out = new Set();
  for (const part of base.split(/\s+and\s+|\s*&\s*|\s*\/\s*|,/)) {
    const t = part.trim(); if (t.length < 3) continue;
    out.add(t); out.add(t.replace(TAIL, '')); out.add(t.replace(/-/g, ' '));
  }
  return [...out].filter((p) => p.length >= 4 || /\d/.test(p));
};

/** True when the page text is clearly about this specific condition (not a menu, an error page or a broader topic). */
export const looksOnTopic = (text, name) => {
  if (!text || text.length < 1500) return false;
  const lower = text.toLowerCase().replace(/\s+/g, ' ');
  return namePhrases(name).some((p) => lower.split(p).length - 1 >= 3);
};

const defaultLister = async (name, slug) => {
  const out = [];
  const q = encodeURIComponent(String(name).replace(/\(.*?\)/g, ' ').trim());
  try { // MedlinePlus health-topic search (official NIH/NLM web service)
    const u = `https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&term=${q}&retmax=3`;
    await assertPublicUrl(u);
    const r = await fetch(u, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'MediRakshaHealthHubDrafter/1.0 (content drafting)' } });
    if (r.ok) {
      const xml = await r.text();
      for (const m of xml.matchAll(/<document[^>]*\burl="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)) {
        const t = /<content name="title">([\s\S]*?)<\/content>/.exec(m[2]);
        out.push({ title: (t ? t[1].replace(/<[^>]+>/g, '') : name).trim(), url: m[1].replace(/&amp;/g, '&') });
      }
    }
  } catch { /* the other organisations below are still tried */ }
  const ns = dashed(name);
  for (const d of new Set([slug, ns])) {
    if (!d) continue;
    out.push({ title: `${name} (NHS)`, url: `https://www.nhs.uk/conditions/${d}/` });
    out.push({ title: `${name} (WHO fact sheet)`, url: `https://www.who.int/news-room/fact-sheets/detail/${d}` });
    out.push({ title: `${name} (CDC)`, url: `https://www.cdc.gov/${d}/index.html` });
  }
  return out;
};
let lister = defaultLister;
export const setLister = (fn) => { lister = fn || defaultLister; };

const saveDiscovered = (slug, picked) => {
  const all = readJson(PATHS.sourceCandidates) || {};
  const have = new Set((all[slug] || []).map((c) => normUrl(c.url)));
  all[slug] = [...(all[slug] || []), ...picked.filter((c) => !have.has(normUrl(c.url))).map((c) => ({ title: c.title, url: c.url, discovered: todayIso() }))];
  atomicWrite(PATHS.sourceCandidates, `${JSON.stringify(all, null, 2)}\n`);
};

/** Finds extra readable, on-topic pages from organisations not already used. Returns [{title, url, text}]. */
export const discoverSources = async (name, slug, usedUrls, usedOrgs, need) => {
  const found = []; const orgs = new Set(usedOrgs); const urls = new Set(usedUrls.map(normUrl));
  let cands = [];
  try { cands = await lister(name, slug); } catch { cands = []; }
  for (const c of cands) {
    if (found.length >= need) break;
    if (!c?.url || !isAuthoritative(c.url) || urls.has(normUrl(c.url)) || orgs.has(orgOf(c.url))) continue;
    try {
      const text = await fetchCached(c.url);
      if (!looksOnTopic(text, name)) continue;
      found.push({ title: c.title, url: c.url, text }); orgs.add(orgOf(c.url)); urls.add(normUrl(c.url));
    } catch { /* not readable: try the next */ }
  }
  if (found.length) saveDiscovered(slug, found);
  return found;
};

/** Reads up to SETTINGS.maxSources pages (more where source-limits.json says so). Returns the readable sources (with text) and the ones that failed. */
export const gatherSources = async (conditionId, slug, name = slug) => {
  const cands = await candidateSources(conditionId, slug);
  const sources = []; const failed = [];
  // A few articles need an extra page (e.g. one for emergency signs); everything else keeps the default limit.
  const limit = Math.max(SETTINGS.maxSources, Number((readJson(PATHS.sourceLimits) || {})[slug]) || 0);
  const add = (c, text) => sources.push({
    id: `S${sources.length + 1}`, title: c.title, url: c.url, org: c.org || orgOf(c.url), host: hostOf(c.url), authoritative: true,
    publication_date: c.publication_date || null, accessed: todayIso(), chars: text.length,
    content_hash: crypto.createHash('sha256').update(text).digest('hex').slice(0, 16), text,
  });
  for (const c of cands) {
    if (sources.length >= limit) break;
    try { add(c, await fetchCached(c.url)); } catch (e) { failed.push({ url: c.url, error: String(e.message || e).slice(0, 160) }); }
  }
  let discovered = 0;
  if (sources.length < SETTINGS.minSources) {
    const extra = await discoverSources(name, slug, [...cands.map((c) => c.url), ...failed.map((f) => f.url)], sources.map((s) => s.org), SETTINGS.minSources - sources.length);
    for (const c of extra) { add(c, c.text); discovered++; }
  }
  return { sources, failed, candidates: cands.length, discovered };
};

/** Text-free description of the sources, safe to store as an artifact. */
export const describeSources = (sources) => sources.map(({ text, ...s }) => s);

/** Reloads the page text for already-selected sources (resumed runs). Uses the cache; refetches only on a miss. */
export const reloadSourceText = async (described) => {
  const out = [];
  for (const s of described) {
    try { out.push({ ...s, text: await fetchCached(s.url) }); } catch { /* a page that disappeared is simply skipped */ }
  }
  return out;
};
export const cacheExists = () => fs.existsSync(PATHS.cache);
