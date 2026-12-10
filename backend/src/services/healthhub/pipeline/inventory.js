import fs from 'node:fs';
import { pool } from '../../../config/db.js';
import { CONDITIONS } from '../../../data/healthhubContent.js';
import { MORE_CONDITIONS } from '../../../data/healthhubContentMore.js';
import { MORE_CONDITIONS_2 } from '../../../data/healthhubContentMore2.js';
import { MORE_CONDITIONS_3 } from '../../../data/healthhubContentMore3.js';
import { CONTENT_FILE } from '../healthhubContentSync.js';
import { normName } from '../healthhubCatalogService.js';
import { PATHS, STATUS, REQUIRED_SECTIONS } from './config.js';
import { atomicWrite } from './state.js';
import { toCsv, wordCount } from './text.js';

// Phase 2: the master disease and condition inventory.
// Merges every place MediRaksha already stores conditions (database, portable content file, seed data, source catalog)
// into one list. Nothing is dropped or merged away: possible duplicates are only REPORTED, with their aliases kept.

const SEED = [...CONDITIONS, ...MORE_CONDITIONS, ...MORE_CONDITIONS_2, ...MORE_CONDITIONS_3];
const CORE = ['overview', 'symptoms', 'causes', 'treatment', 'prevention', 'when_to_seek_care'];
const EXTENDED = ['understanding', 'living_with', 'faq'];
export const MIN_WORDS_STANDARD = 900;

/** Order-insensitive key so "Type 2 diabetes" and "Diabetes type 2" collide. */
export const tokenKey = (s) => normName(s).split(' ').filter(Boolean).sort().join(' ');

/**
 * Articles whose NAME is also the name or an alias of another article (exact, or the same words in another order).
 * Alias-to-alias overlap is ignored because broad aliases ("lung infection") legitimately appear on several articles.
 * Reported only, never merged.
 */
export const detectDuplicates = (rows) => {
  const byName = new Map();
  for (const r of rows) { const k = tokenKey(r.name); if (k) (byName.get(k) || byName.set(k, new Set()).get(k)).add(r.slug); }
  const out = new Map();
  const link = (a, b) => { if (a !== b) { out.set(a, [...new Set([...(out.get(a) || []), b])]); out.set(b, [...new Set([...(out.get(b) || []), a])]); } };
  for (const r of rows) {
    for (const label of [r.name, ...r.aliases]) {
      const hit = byName.get(tokenKey(label));
      if (hit) for (const other of hit) link(r.slug, other);
    }
  }
  return out;
};

/** complete | needs_enrichment (below the new standard) | incomplete (missing core sections or no article) */
export const assessCompleteness = ({ article_exists, sections, words }) => {
  if (!article_exists) return { completeness: 'missing', missing: [...CORE, ...EXTENDED] };
  const have = new Set(sections);
  const missing = [...CORE, ...EXTENDED].filter((k) => !have.has(k));
  const missingCore = CORE.filter((k) => !have.has(k));
  if (missingCore.some((k) => REQUIRED_SECTIONS.includes(k))) return { completeness: 'incomplete', missing };
  if (words < MIN_WORDS_STANDARD || EXTENDED.some((k) => !have.has(k))) return { completeness: 'needs_enrichment', missing };
  return { completeness: 'complete', missing };
};

export const buildInventory = async ({ ledger } = {}) => {
  const conds = (await pool.query(
    `SELECT c.id, c.name, c.slug, c.status, c.review_status, c.reviewed_by, c.content_version, c.updated_at, cat.slug AS category
       FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id ORDER BY c.slug`)).rows;
  const secs = (await pool.query('SELECT condition_id, section_type, content FROM health_condition_sections')).rows;
  const als = (await pool.query('SELECT condition_id, alias FROM health_condition_aliases')).rows;
  const refs = (await pool.query('SELECT condition_id, COUNT(*)::int AS n FROM health_condition_references GROUP BY 1')).rows;
  const cat = (await pool.query(
    `SELECT condition_id, title, aliases, source_key FROM health_source_catalog WHERE condition_id IS NOT NULL`)).rows;
  const revs = new Set((await pool.query('SELECT condition_id FROM health_content_revisions')).rows.map((r) => r.condition_id));
  const group = (rows, key = 'condition_id') => rows.reduce((m, r) => ((m[r[key]] ||= []).push(r), m), {});
  const S = group(secs), A = group(als), C = group(cat);
  const R = Object.fromEntries(refs.map((r) => [r.condition_id, r.n]));
  const json = fs.existsSync(CONTENT_FILE) ? JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8')).articles || [] : [];
  const jsonSlugs = new Set(json.map((a) => a.slug));
  const seedBySlug = new Map(SEED.map((c) => [c.slug, c]));

  const rows = conds.map((c) => {
    const sections = (S[c.id] || []).map((s) => s.section_type);
    const words = (S[c.id] || []).reduce((n, s) => n + wordCount(s.content), 0);
    const aliases = [...new Set([
      ...(A[c.id] || []).map((a) => a.alias),
      ...(seedBySlug.get(c.slug)?.aliases || []),
      ...(C[c.id] || []).flatMap((x) => [x.title, ...(x.aliases || [])]),
    ].filter((a) => a && normName(a) !== normName(c.name)))];
    const found = ['db', ...(jsonSlugs.has(c.slug) ? ['content_json'] : []), ...(seedBySlug.has(c.slug) ? ['seed'] : []), ...((C[c.id] || []).length ? ['catalog'] : [])];
    const a = assessCompleteness({ article_exists: true, sections, words });
    const rec = ledger?.articles?.[c.slug];
    return {
      condition_id: c.id, name: c.name, slug: c.slug, category: c.category, aliases, found_in: found,
      article_exists: true, db_status: c.status, review_status: c.review_status, words, sections,
      reference_count: R[c.id] || 0, pending_revision: revs.has(c.id),
      completeness: a.completeness, missing_sections: a.missing,
      generation_status: rec?.status || STATUS.NOT_STARTED,
    };
  });
  const dups = detectDuplicates(rows);
  for (const r of rows) r.possible_duplicates = dups.get(r.slug) || [];

  // Seed / content-file entries with no database row (e.g. a fresh database that has not imported them yet).
  const have = new Set(rows.map((r) => r.slug));
  const orphan = [...seedBySlug.values()].filter((c) => !have.has(c.slug)).map((c) => c.slug);
  const orphanJson = json.filter((a) => !have.has(a.slug)).map((a) => a.slug);

  // Topics the approved sources publish that MediRaksha has no article for. Proposals only: not existing records.
  const known = new Set(rows.flatMap((r) => [r.name, ...r.aliases].map(normName)));
  const proposed = (await pool.query(
    `SELECT source_key, title, url, topic_groups, status FROM health_source_catalog
      WHERE status = 'new' AND condition_id IS NULL ORDER BY source_key, title`)).rows
    .filter((p) => !known.has(normName(p.title)));
  return { rows, orphan_seed_slugs: orphan, orphan_content_slugs: orphanJson, proposed };
};

export const writeInventory = (inv) => {
  const rows = inv.rows.map((r) => ({
    ...r, aliases: r.aliases.join(' | '), found_in: r.found_in.join('+'), sections: r.sections.length,
    missing_sections: r.missing_sections.join(' '), possible_duplicates: r.possible_duplicates.join(' | '),
  }));
  atomicWrite(PATHS.inventoryCsv, toCsv(rows, ['condition_id', 'name', 'slug', 'category', 'aliases', 'found_in', 'article_exists', 'db_status',
    'review_status', 'words', 'sections', 'reference_count', 'pending_revision', 'completeness', 'missing_sections', 'generation_status', 'possible_duplicates']));
  atomicWrite(PATHS.proposedCsv, toCsv(inv.proposed.map((p) => ({ ...p, topic_groups: (p.topic_groups || []).join(' | ') })),
    ['source_key', 'title', 'url', 'topic_groups', 'status']));
  return { rows: rows.length, proposed: inv.proposed.length };
};
