import fs from 'node:fs';
import { pool } from '../../config/db.js';

// Portable copy of the published HealthHub articles, kept in the repo so a fresh
// database (another machine, staging, production) gets the same content.
export const CONTENT_FILE = new URL('../../db/healthhub-content.json', import.meta.url);

/** Writes every published article, with sections, aliases and reference links, to the content file. */
export const exportContent = async () => {
  const conds = (await pool.query(
    `SELECT c.id, c.name, c.slug, c.short_description, cat.slug AS category, c.featured, c.content_origin,
            c.legal_status, c.review_status, c.reviewed_by
       FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.status = 'published' ORDER BY c.slug`)).rows;
  const ids = conds.map((c) => c.id);
  const secs = (await pool.query(
    `SELECT condition_id, section_type, title, content FROM health_condition_sections
      WHERE condition_id = ANY($1) ORDER BY condition_id, display_order`, [ids])).rows;
  const als = (await pool.query(
    `SELECT condition_id, alias FROM health_condition_aliases WHERE condition_id = ANY($1) ORDER BY id`, [ids])).rows;
  const refs = (await pool.query(
    `SELECT r.condition_id, s.name AS source, r.reference_title, r.reference_url, r.attribution_text, r.licence_status
       FROM health_condition_references r LEFT JOIN health_sources s ON s.id = r.source_id
      WHERE r.condition_id = ANY($1) ORDER BY r.condition_id, r.display_order`, [ids])).rows;
  const by = (rows) => rows.reduce((m, r) => ((m[r.condition_id] ||= []).push(r), m), {});
  const S = by(secs), A = by(als), R = by(refs);
  const out = conds.map(({ id, ...c }) => ({
    ...c,
    sections: (S[id] || []).map(({ condition_id, ...s }) => s),
    aliases: (A[id] || []).map((a) => a.alias),
    references: (R[id] || []).map(({ condition_id, ...r }) => r),
  }));
  fs.writeFileSync(CONTENT_FILE, JSON.stringify({ version: 1, articles: out }, null, 1) + '\n');
  return out.length;
};

/** Adds any article from the content file that is not already in the database (matched by slug). Never overwrites. */
export const importContent = async () => {
  if (!fs.existsSync(CONTENT_FILE)) return 0;
  const { articles = [] } = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'));
  const cats = new Map((await pool.query('SELECT id, slug FROM health_categories')).rows.map((r) => [r.slug, r.id]));
  const srcs = new Map((await pool.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));
  let added = 0;
  for (const a of articles) {
    const categoryId = cats.get(a.category);
    if (!categoryId) continue;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ins = await client.query(
        `INSERT INTO health_conditions (name, slug, short_description, category_id, status, featured, content_origin,
                                        legal_status, review_status, reviewed_by, published_at)
         VALUES ($1,$2,$3,$4,'published',$5,$6,$7,$8,$9,NOW())
         ON CONFLICT (slug) DO NOTHING RETURNING id`,
        [a.name, a.slug, a.short_description, categoryId, !!a.featured, a.content_origin || 'original',
         a.legal_status || 'not_required', a.review_status || 'unreviewed', a.reviewed_by || null]);
      if (!ins.rows[0]) { await client.query('ROLLBACK'); continue; }
      const id = ins.rows[0].id;
      for (const [i, s] of a.sections.entries()) {
        await client.query(
          `INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order) VALUES ($1,$2,$3,$4,$5)`,
          [id, s.section_type, s.title, s.content, i + 1]);
      }
      for (const al of a.aliases || []) {
        await client.query('INSERT INTO health_condition_aliases (condition_id, alias) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, al]);
      }
      for (const [i, r] of (a.references || []).entries()) {
        await client.query(
          `INSERT INTO health_condition_references (condition_id, source_id, reference_title, reference_url, attribution_text, licence_status, display_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (condition_id, reference_url) DO NOTHING`,
          [id, srcs.get(r.source) ?? null, r.reference_title, r.reference_url, r.attribution_text || null, r.licence_status || 'link_only', i]);
      }
      await client.query('COMMIT');
      added++;
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`HealthHub content import skipped "${a.slug}":`, err.message);
    } finally {
      client.release();
    }
  }
  return added;
};
