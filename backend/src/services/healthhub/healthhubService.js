import { expandQuery, fuzzyMatch } from './healthhubSearch.js';
import { pool } from '../../config/db.js';
import { SECTION_TITLES } from './healthhubSetup.js';

// Public visibility: only these statuses are ever returned to the public.
// 'needs_update' stays visible (content is preserved until a new version is approved).
export const PUBLIC_STATUSES = ['published', 'needs_update'];

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 12;

export const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const clampPage = (page, limit) => {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit, 10) || DEFAULT_LIMIT));
  return { page: p, limit: l, offset: (p - 1) * l };
};

const CARD_COLS = `c.id, c.name, c.slug, c.short_description, c.featured, c.initial,
  cat.name AS category_name, cat.slug AS category_slug, cat.icon AS category_icon`;

// ── Categories ───────────────────────────────────────────────────────────────

export const listCategories = async () => {
  const { rows } = await pool.query(
    `SELECT cat.id, cat.name, cat.slug, cat.description, cat.body_system, cat.icon, cat.parent_id,
            COUNT(c.id)::int AS condition_count
       FROM health_categories cat
       LEFT JOIN health_conditions c ON c.category_id = cat.id AND c.status = ANY($1)
      WHERE cat.is_active
      GROUP BY cat.id
      ORDER BY cat.display_order, cat.name`,
    [PUBLIC_STATUSES]
  );
  return rows;
};

export const getCategoryBySlug = async (slug) => {
  const { rows } = await pool.query(
    `SELECT cat.id, cat.name, cat.slug, cat.description, cat.body_system, cat.icon,
            (SELECT COUNT(*)::int FROM health_conditions c WHERE c.category_id = cat.id AND c.status = ANY($2)) AS condition_count
       FROM health_categories cat WHERE cat.slug = $1 AND cat.is_active`,
    [slug, PUBLIC_STATUSES]
  );
  return rows[0] || null;
};

// ── Listing / search ─────────────────────────────────────────────────────────

// ── Search ───────────────────────────────────────────────────────────────────

let indexCache = { at: 0, rows: [] };
/** Names and aliases of every public article, cached briefly, used for typo-tolerant matching. */
export const getSearchIndex = async () => {
  if (Date.now() - indexCache.at < 60000) return indexCache.rows;
  const { rows } = await pool.query(
    `SELECT c.id, c.name, COALESCE(array_agg(a.alias) FILTER (WHERE a.alias IS NOT NULL), '{}') AS aliases
       FROM health_conditions c LEFT JOIN health_condition_aliases a ON a.condition_id = c.id
      WHERE c.status = ANY($1) GROUP BY c.id, c.name`, [PUBLIC_STATUSES]);
  indexCache = { at: Date.now(), rows: rows.map((r) => ({ id: r.id, name: r.name, labels: [r.name, ...r.aliases] })) };
  return indexCache.rows;
};
export const clearSearchIndex = () => { indexCache = { at: 0, rows: [] }; };

/**
 * Paginated listing. Supports category, letter, body system, "reviewed only", text query and sorting.
 * Search order: exact name/alias > name prefix > alias prefix > name contains > alias contains >
 * full-text match (ts_rank breaks ties). Common alternative names widen the query, and when nothing
 * matches, close spellings are offered ("did you mean") and returned as results.
 */
export const listConditions = async ({ category, letter, q, sort, page, limit, reviewed, bodySystem }) => {
  const pg = clampPage(page, limit);
  const where = ['c.status = ANY($1)'];
  const params = [PUBLIC_STATUSES];
  const add = (arr, v) => { arr.push(v); return `$${arr.length}`; };

  if (category) where.push(`cat.slug = ${add(params, category)}`);
  if (letter) where.push(`c.initial = ${add(params, letter.toUpperCase())}`);
  if (bodySystem) where.push(`cat.body_system = ${add(params, bodySystem)}`);
  if (reviewed) where.push(`c.review_status <> 'unreviewed'`);

  const aliasExists = (cond) =>
    `EXISTS (SELECT 1 FROM health_condition_aliases a WHERE a.condition_id = c.id AND ${cond})`;

  // Ranking parameters are only added to the items query, never the count query
  // (PostgreSQL rejects bind parameters that the statement does not reference).
  let rankSelect = '0 AS rank, 0 AS rank2';
  let rankParams = params;
  const query = (q || '').trim().slice(0, 100);
  const terms = query ? [query, ...expandQuery(query)] : [];
  if (query) {
    const contains = add(params, terms.map((t) => `%${escapeLike(t)}%`));
    const tsq = add(params, terms.join(' or '));
    where.push(`(c.name ILIKE ANY(${contains}::text[]) OR ${aliasExists(`a.alias ILIKE ANY(${contains}::text[])`)}
                 OR c.search_vector @@ websearch_to_tsquery('english', ${tsq}))`);

    rankParams = [...params];
    const raw = add(rankParams, terms.map((t) => t.toLowerCase()));
    const prefix = add(rankParams, terms.map((t) => `${escapeLike(t)}%`));
    rankSelect = `CASE
      WHEN LOWER(c.name) = ANY(${raw}::text[]) OR ${aliasExists(`a.normalized_alias = ANY(${raw}::text[])`)} THEN 0
      WHEN c.name ILIKE ANY(${prefix}::text[]) THEN 1
      WHEN ${aliasExists(`a.alias ILIKE ANY(${prefix}::text[])`)} THEN 2
      WHEN c.name ILIKE ANY(${contains}::text[]) THEN 3
      WHEN ${aliasExists(`a.alias ILIKE ANY(${contains}::text[])`)} THEN 4
      ELSE 5 END AS rank,
      -ts_rank(c.search_vector, websearch_to_tsquery('english', ${tsq})) AS rank2`;
  }

  const orderBy = query && sort !== 'name'
    ? 'rank ASC, rank2 ASC, c.name ASC'
    : sort === 'popular' ? 'c.view_count DESC, c.name ASC'
    : 'c.name ASC';

  const base = `FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id WHERE ${where.join(' AND ')}`;
  const [{ rows: items }, { rows: cnt }] = await Promise.all([
    pool.query(
      `SELECT ${CARD_COLS}, ${rankSelect} ${base} ORDER BY ${orderBy} LIMIT ${pg.limit} OFFSET ${pg.offset}`,
      rankParams
    ),
    pool.query(`SELECT COUNT(*)::int AS total ${base}`, params),
  ]);

  const total = cnt[0].total;
  const meta = {};
  if (terms.length > 1) meta.also_searched = terms.slice(1);
  let result = {
    items: items.map(({ rank, rank2, ...rest }) => rest),
    pagination: { page: pg.page, limit: pg.limit, total, totalPages: Math.max(1, Math.ceil(total / pg.limit)) },
    meta,
  };

  // Nothing matched: look for close spellings of names and aliases, within the same filters.
  if (query && total === 0 && pg.page === 1) {
    const close = fuzzyMatch(query, await getSearchIndex(), 8);
    if (close.length) {
      const fp = [PUBLIC_STATUSES]; const fw = ['c.status = ANY($1)'];
      const ids = close.map((c) => c.id);
      fw.push(`c.id = ANY(${add(fp, ids)}::int[])`);
      if (category) fw.push(`cat.slug = ${add(fp, category)}`);
      if (letter) fw.push(`c.initial = ${add(fp, letter.toUpperCase())}`);
      if (bodySystem) fw.push(`cat.body_system = ${add(fp, bodySystem)}`);
      if (reviewed) fw.push(`c.review_status <> 'unreviewed'`);
      const { rows } = await pool.query(
        `SELECT ${CARD_COLS} FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id WHERE ${fw.join(' AND ')}`, fp);
      const order = new Map(ids.map((id, i) => [id, i]));
      rows.sort((a, b) => order.get(a.id) - order.get(b.id));
      if (rows.length) {
        result = {
          items: rows.slice(0, pg.limit),
          pagination: { page: 1, limit: pg.limit, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / pg.limit)) },
          meta: { ...meta, did_you_mean: rows[0].name, fuzzy: true },
        };
      }
    }
  }
  return result;
};

export const suggest = async (q) => {
  const query = (q || '').trim().slice(0, 60);
  if (query.length < 2) return [];
  const terms = [query, ...expandQuery(query)];
  const contains = terms.map((t) => `%${escapeLike(t)}%`);
  const prefix = terms.map((t) => `${escapeLike(t)}%`);
  const { rows } = await pool.query(
    `SELECT c.name, c.slug, cat.name AS category_name,
            (SELECT a.alias FROM health_condition_aliases a
              WHERE a.condition_id = c.id AND a.alias ILIKE ANY($3::text[]) ORDER BY a.alias LIMIT 1) AS matched_alias
       FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.status = ANY($1)
        AND (c.name ILIKE ANY($2::text[]) OR EXISTS (SELECT 1 FROM health_condition_aliases a WHERE a.condition_id = c.id AND a.alias ILIKE ANY($2::text[])))
      ORDER BY (c.name ILIKE ANY($3::text[])) DESC, c.name
      LIMIT 8`,
    [PUBLIC_STATUSES, contains, prefix]
  );
  if (rows.length || query.length < 3) return rows;
  // No direct match: offer close spellings so a typo still reaches the right article.
  const close = fuzzyMatch(query, await getSearchIndex(), 5);
  if (!close.length) return [];
  const byId = await pool.query(
    `SELECT c.id, c.name, c.slug, cat.name AS category_name FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.id = ANY($1::int[]) AND c.status = ANY($2)`, [close.map((c) => c.id), PUBLIC_STATUSES]);
  const order = new Map(close.map((c, i) => [c.id, i]));
  return byId.rows.sort((a, b) => order.get(a.id) - order.get(b.id))
    .map(({ id, ...r }) => {
      const label = close.find((c) => c.id === id)?.label;
      return { ...r, matched_alias: label && label !== r.name ? label : null };
    });
};

export const listLetters = async () => {
  const { rows } = await pool.query(
    `SELECT initial AS letter, COUNT(*)::int AS count FROM health_conditions
      WHERE status = ANY($1) GROUP BY initial ORDER BY initial`,
    [PUBLIC_STATUSES]
  );
  return rows;
};

export const listFeatured = async (limit = 8) => {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLS} FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.status = ANY($1) AND c.featured ORDER BY c.name LIMIT $2`,
    [PUBLIC_STATUSES, limit]
  );
  return rows;
};

// Popularity is real: ordered by recorded views; conditions never viewed are excluded.
export const listPopular = async (limit = 8) => {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLS} FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.status = ANY($1) AND c.view_count > 0 ORDER BY c.view_count DESC, c.name LIMIT $2`,
    [PUBLIC_STATUSES, limit]
  );
  return rows;
};

// ── Detail ───────────────────────────────────────────────────────────────────

export const getConditionBySlug = async (slug) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.name, c.slug, c.short_description, c.status, c.content_origin, c.review_status,
            c.reviewed_by, c.content_version, c.published_at, c.last_reviewed_at, c.next_review_due_at,
            c.updated_at, c.initial,
            cat.id AS category_id, cat.name AS category_name, cat.slug AS category_slug
       FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.slug = $1 AND c.status = ANY($2)`,
    [slug, PUBLIC_STATUSES]
  );
  const condition = rows[0];
  if (!condition) return null;

  const revised = await getPublicPipelineRevision(condition);
  if (revised) return revised;

  const [sections, references, aliases] = await Promise.all([
    pool.query(
      `SELECT section_type, title, content FROM health_condition_sections
        WHERE condition_id = $1 AND TRIM(content) <> '' ORDER BY display_order`,
      [condition.id]
    ),
    pool.query(
      `SELECT r.id, r.reference_title, r.reference_url, r.publication_date, r.access_date,
              r.attribution_text, r.licence_status, s.name AS source_name
         FROM health_condition_references r LEFT JOIN health_sources s ON s.id = r.source_id
        WHERE r.condition_id = $1 ORDER BY r.display_order, r.id`,
      [condition.id]
    ),
    pool.query(`SELECT alias FROM health_condition_aliases WHERE condition_id = $1 ORDER BY alias`, [condition.id]),
  ]);

  return {
    ...condition,
    freshness: computeFreshness(condition),
    sections: sections.rows,
    references: references.rows,
    aliases: aliases.rows.map((a) => a.alias),
  };
};

// Owner decision (2026-12-10): for a live article with a pending automatic (AI-pipeline or source-monitor) revision,
// show the newer revision to the public instead of the older live text, always marked
// as not yet reviewed. Nothing in the database is changed or approved by this; the
// revision still waits for clinical approval in the admin workflow. Set
// HEALTHHUB_SHOW_UNREVIEWED_REVISIONS=false to go back to showing only the live text.
export const PIPELINE_REVISION_PREFIX = 'AI content pipeline';
// Automatic drafts made by the source monitor after a cited page changed are shown the same way.
export const MONITOR_REVISION_PREFIX = 'Drafted automatically after the source page changed';
export const showUnreviewedRevisions = () => process.env.HEALTHHUB_SHOW_UNREVIEWED_REVISIONS !== 'false';

export const getPublicPipelineRevision = async (condition, db = pool) => {
  if (!showUnreviewedRevisions()) return null;
  const { rows } = await db.query(
    `SELECT payload FROM health_content_revisions
      WHERE condition_id = $1 AND status IN ('draft','pending_review')
        AND (change_summary LIKE $2 OR change_summary LIKE $3)`,
    [condition.id, `${PIPELINE_REVISION_PREFIX}%`, `${MONITOR_REVISION_PREFIX}%`]
  );
  const p = rows[0]?.payload;
  if (!p || !Array.isArray(p.sections) || !p.sections.some((s) => s?.content?.trim())) return null;

  const order = (x, i) => (Number.isFinite(x?.display_order) ? x.display_order : i);
  const sections = p.sections
    .map((s, i) => ({ s, o: order(s, i) }))
    .filter(({ s }) => s?.content && s.content.trim() !== '')
    .sort((a, b) => a.o - b.o)
    .map(({ s }) => ({
      section_type: s.section_type,
      // Pipeline revisions store only the section type; use the same headings an approved article gets.
      title: (typeof s.title === 'string' && s.title.trim()) || SECTION_TITLES[s.section_type]
        || String(s.section_type || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
      content: s.content,
    }));

  const refs = (Array.isArray(p.references) ? p.references : [])
    .map((r, i) => ({ r, o: order(r, i) })).sort((a, b) => a.o - b.o).map(({ r }) => r);
  const sourceIds = [...new Set(refs.map((r) => r.source_id).filter(Number.isInteger))];
  const names = new Map();
  if (sourceIds.length) {
    const s = await db.query('SELECT id, name FROM health_sources WHERE id = ANY($1)', [sourceIds]);
    for (const row of s.rows) names.set(row.id, row.name);
  }
  const references = refs.map((r, i) => ({
    id: `rev-${i}`,
    reference_title: r.reference_title,
    reference_url: r.reference_url,
    publication_date: r.publication_date ?? null,
    access_date: r.access_date ?? null,
    attribution_text: r.attribution_text ?? null,
    licence_status: r.licence_status ?? null,
    source_name: names.get(r.source_id) ?? null,
  }));

  const shown = {
    ...condition,
    short_description: p.short_description || condition.short_description,
    review_status: 'unreviewed',
    reviewed_by: null,
    last_reviewed_at: null,
    showing_unreviewed_revision: true,
  };
  return {
    ...shown,
    freshness: computeFreshness(shown),
    sections,
    references,
    aliases: Array.isArray(p.aliases) ? [...p.aliases].sort((a, b) => a.localeCompare(b)) : [],
  };
};

// Freshness is derived from real review dates only.
export const computeFreshness = ({ review_status, last_reviewed_at, next_review_due_at, status }) => {
  if (status === 'needs_update') return 'update_available';
  if (review_status === 'unreviewed' || !last_reviewed_at) return 'not_reviewed';
  if (next_review_due_at && new Date(next_review_due_at) < new Date()) return 'review_overdue';
  return 'recently_reviewed';
};

export const listRelated = async (slug, limit = 6) => {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLS}, r.relationship_type
       FROM health_conditions src
       JOIN health_related_conditions r ON r.condition_id = src.id AND r.review_status = 'approved'
       JOIN health_conditions c ON c.id = r.related_condition_id AND c.status = ANY($2)
       JOIN health_categories cat ON cat.id = c.category_id
      WHERE src.slug = $1 AND src.status = ANY($2)
      ORDER BY c.name LIMIT $3`,
    [slug, PUBLIC_STATUSES, limit]
  );
  return rows;
};

// ── View counting (bounded in-memory de-duplication per client+condition) ─────

const VIEW_TTL_MS = 30 * 60 * 1000;
const VIEW_CACHE_MAX = 5000;
const seen = new Map();

export const recordPublicView = async (conditionId, clientKey) => {
  const key = `${clientKey}:${conditionId}`;
  const now = Date.now();
  const last = seen.get(key);
  if (last && now - last < VIEW_TTL_MS) return;

  if (seen.size >= VIEW_CACHE_MAX) {
    for (const [k, t] of seen) if (now - t >= VIEW_TTL_MS) seen.delete(k);
    if (seen.size >= VIEW_CACHE_MAX) seen.clear();
  }
  seen.set(key, now);
  await pool.query('UPDATE health_conditions SET view_count = view_count + 1 WHERE id = $1', [conditionId]);
};
