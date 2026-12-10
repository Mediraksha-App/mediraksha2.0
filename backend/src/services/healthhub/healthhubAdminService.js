import { pool } from '../../config/db.js';
import { clampPage } from './healthhubService.js';
import { SECTION_TITLES } from './healthhubSetup.js';

export class HealthHubError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const SECTION_TYPES = Object.keys(SECTION_TITLES);
const CONTENT_ORIGINS = ['original', 'licensed_adapted', 'external_link', 'permission_based'];
const LEGAL_STATUSES = ['not_required', 'pending', 'verified'];
const REVIEW_STATUSES = ['unreviewed', 'editorial_reviewed', 'medically_reviewed'];
const REF_LICENCES = ['unknown', 'link_only', 'licensed', 'permission_granted'];
const REL_TYPES = ['related', 'same_body_system', 'shared_risk_factors', 'commonly_discussed_together'];
const REL_REVIEW = ['pending', 'approved', 'rejected'];

// Allowed lifecycle transitions. Anything else is rejected.
const TRANSITIONS = {
  draft: ['pending_review'],
  pending_review: ['approved', 'draft'],
  approved: ['published', 'draft'],
  published: ['needs_update', 'archived'],
  needs_update: ['archived'],
  archived: ['draft'],
};

export const slugify = (s) =>
  String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 200);

const isHttpUrl = (u) => {
  try {
    const url = new URL(u);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch { return false; }
};

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const optDate = (v) => (v ? String(v).slice(0, 10) : null);

// ── Validation ───────────────────────────────────────────────────────────────

export const validateConditionPayload = (b, { partial = false } = {}) => {
  const errors = [];
  const need = (cond, msg) => { if (!cond) errors.push(msg); };
  const has = (k) => b[k] !== undefined;

  if (!partial || has('name')) need(str(b.name, 200).length >= 2, 'name is required (2-200 chars)');
  if (!partial || has('short_description')) need(str(b.short_description, 500).length >= 10, 'short_description is required (10-500 chars)');
  if (!partial || has('category_id')) need(Number.isInteger(b.category_id) && b.category_id > 0, 'category_id must be a valid category id');
  if (has('slug')) need(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.slug || ''), 'slug must be lowercase letters, numbers and hyphens');
  if (has('content_origin')) need(CONTENT_ORIGINS.includes(b.content_origin), `content_origin must be one of ${CONTENT_ORIGINS.join(', ')}`);
  if (has('legal_status')) need(LEGAL_STATUSES.includes(b.legal_status), `legal_status must be one of ${LEGAL_STATUSES.join(', ')}`);
  if (has('review_status')) need(REVIEW_STATUSES.includes(b.review_status), `review_status must be one of ${REVIEW_STATUSES.join(', ')}`);

  if (has('sections')) {
    need(Array.isArray(b.sections), 'sections must be an array');
    const seen = new Set();
    for (const s of Array.isArray(b.sections) ? b.sections : []) {
      need(SECTION_TYPES.includes(s?.section_type), `invalid section_type "${s?.section_type}"`);
      need(str(s?.content, 20000).length > 0, `section "${s?.section_type}" has empty content`);
      need(!seen.has(s?.section_type), `duplicate section "${s?.section_type}"`);
      seen.add(s?.section_type);
    }
  }
  if (has('aliases')) need(Array.isArray(b.aliases) && b.aliases.every((a) => typeof a === 'string' && a.trim().length > 0 && a.length <= 200), 'aliases must be an array of non-empty strings');
  if (has('references')) {
    need(Array.isArray(b.references), 'references must be an array');
    for (const r of Array.isArray(b.references) ? b.references : []) {
      need(str(r?.reference_title, 300).length > 0, 'each reference needs reference_title');
      need(isHttpUrl(r?.reference_url) && r.reference_url.length <= 600, 'each reference needs a valid http(s) reference_url');
      if (r?.licence_status !== undefined) need(REF_LICENCES.includes(r.licence_status), `reference licence_status must be one of ${REF_LICENCES.join(', ')}`);
    }
  }
  if (has('related')) {
    need(Array.isArray(b.related), 'related must be an array');
    for (const r of Array.isArray(b.related) ? b.related : []) {
      need(Number.isInteger(r?.condition_id) && r.condition_id > 0, 'each related item needs condition_id');
      if (r?.relationship_type !== undefined) need(REL_TYPES.includes(r.relationship_type), `relationship_type must be one of ${REL_TYPES.join(', ')}`);
      if (r?.review_status !== undefined) need(REL_REVIEW.includes(r.review_status), `related review_status must be one of ${REL_REVIEW.join(', ')}`);
    }
  }
  return errors;
};

// ── Reads ────────────────────────────────────────────────────────────────────

export const listAdminConditions = async ({ status, q, page, limit, ids }) => {
  const pg = clampPage(page, limit);
  const where = []; const params = [];
  if (status) { params.push(status); where.push(`c.status = $${params.length}`); }
  if (Array.isArray(ids) && ids.length) { params.push(ids); where.push(`c.id = ANY($${params.length}::int[])`); }
  if (q) { params.push(`%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`); where.push(`c.name ILIKE $${params.length}`); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [items, cnt] = await Promise.all([
    pool.query(
      `SELECT c.id, c.name, c.slug, c.status, c.review_status, c.legal_status, c.content_origin, c.featured,
              c.content_version, c.updated_at, c.next_review_due_at, cat.name AS category_name
         FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
         ${w} ORDER BY c.updated_at DESC LIMIT ${pg.limit} OFFSET ${pg.offset}`, params),
    pool.query(`SELECT COUNT(*)::int AS total FROM health_conditions c ${w}`, params),
  ]);
  const total = cnt.rows[0].total;
  return { items: items.rows, pagination: { page: pg.page, limit: pg.limit, total, totalPages: Math.max(1, Math.ceil(total / pg.limit)) } };
};

export const listPipelineDraftPreviews = async ({ q, page, limit } = {}, db = pool) => {
  const pg = clampPage(page, limit);
  const where = ["m.pipeline_status = 'awaiting_clinical_approval'"];
  const params = [];
  const query = String(q || '').trim().slice(0, 100);
  if (query) {
    params.push(`%${query.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    where.push(`(c.name ILIKE $${params.length} OR c.slug ILIKE $${params.length})`);
  }
  const from = `FROM health_article_meta m
    JOIN health_conditions c ON c.id = m.condition_id
    JOIN health_categories cat ON cat.id = c.category_id`;
  const filter = `WHERE ${where.join(' AND ')}`;
  const limitParam = params.length + 1;
  const offsetParam = params.length + 2;
  const [items, count] = await Promise.all([
    db.query(
      `SELECT c.id, c.name, c.slug, c.short_description, c.status AS publication_status,
              c.review_status, c.content_version, c.updated_at, cat.name AS category_name,
              NULLIF(m.quality->>'overall', '')::double precision AS quality_score, m.pipeline_run_at
         ${from} ${filter}
        ORDER BY c.name LIMIT $${limitParam} OFFSET $${offsetParam}`,
      [...params, pg.limit, pg.offset]),
    db.query(`SELECT COUNT(*)::int AS total ${from} ${filter}`, params),
  ]);
  const total = count.rows[0].total;
  return {
    items: items.rows,
    pagination: { page: pg.page, limit: pg.limit, total, totalPages: Math.max(1, Math.ceil(total / pg.limit)) },
  };
};

export const getPipelineDraftPreview = async (slug, db = pool) => {
  const { rows } = await db.query(
    `SELECT c.id, cat.name AS category_name, m.pipeline_status, m.pipeline_run_at, m.quality, m.claim_map,
            m.seo_title, m.meta_description
       FROM health_conditions c
       JOIN health_categories cat ON cat.id = c.category_id
       JOIN health_article_meta m ON m.condition_id = c.id
      WHERE c.slug = $1 AND m.pipeline_status = 'awaiting_clinical_approval'`,
    [slug]);
  const meta = rows[0];
  if (!meta) return null;

  const condition = await getAdminCondition(meta.id, db);
  if (!condition) return null;
  const revision = condition.pending_revision;
  const isPipelineRevision = !!revision?.change_summary?.startsWith('AI content pipeline');
  const draft = isPipelineRevision ? { ...condition, ...revision.payload } : condition;
  const qualityScore = Number(meta.quality?.overall);

  return {
    id: condition.id,
    slug: condition.slug,
    name: draft.name,
    short_description: draft.short_description,
    category_name: meta.category_name,
    publication_status: condition.status,
    draft_status: isPipelineRevision ? revision.status : condition.status,
    draft_type: isPipelineRevision ? 'pending_revision' : 'draft',
    review_status: draft.review_status,
    content_version: condition.content_version,
    updated_at: condition.updated_at,
    pipeline_status: meta.pipeline_status,
    pipeline_run_at: meta.pipeline_run_at,
    quality_score: Number.isFinite(qualityScore) ? qualityScore : null,
    quality: meta.quality,
    claim_map: meta.claim_map,
    seo_title: meta.seo_title,
    meta_description: meta.meta_description,
    article: {
      short_description: draft.short_description,
      sections: draft.sections,
      aliases: draft.aliases,
      references: draft.references,
    },
  };
};

export const getAdminCondition = async (id, db = pool) => {
  const { rows } = await db.query('SELECT * FROM health_conditions WHERE id = $1', [id]);
  if (!rows[0]) return null;
  const { search_vector, ...condition } = rows[0];
  // Sequential: `db` may be a single transaction client, which cannot run queries in parallel.
  const sections = await db.query('SELECT section_type, title, content, display_order FROM health_condition_sections WHERE condition_id = $1 ORDER BY display_order', [id]);
  const aliases = await db.query('SELECT alias FROM health_condition_aliases WHERE condition_id = $1 ORDER BY alias', [id]);
  const references = await db.query('SELECT * FROM health_condition_references WHERE condition_id = $1 ORDER BY display_order, id', [id]);
  const related = await db.query('SELECT r.related_condition_id AS condition_id, c2.name, r.relationship_type, r.review_status FROM health_related_conditions r JOIN health_conditions c2 ON c2.id = r.related_condition_id WHERE r.condition_id = $1 ORDER BY c2.name', [id]);
  const rev = (await db.query('SELECT payload, change_summary, status, editor_id, updated_at FROM health_content_revisions WHERE condition_id = $1', [id])).rows[0] || null;
  return { ...condition, sections: sections.rows, aliases: aliases.rows.map((a) => a.alias), references: references.rows, related: related.rows, pending_revision: rev };
};

// ── Writes ───────────────────────────────────────────────────────────────────

// Immutable snapshot of the full article after a change (history, never rolled back automatically).
const snapshot = async (db, id, actorId, { summary, approval, reviewerId = null }) => {
  const c = await getAdminCondition(id, db);
  const { id: _id, pending_revision: _rev, ...content } = c;
  await db.query(
    `INSERT INTO health_content_versions
       (condition_id, version_number, status, content_snapshot, change_summary, editor_id, reviewer_id, approval_status, published_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, c.content_version, c.status, JSON.stringify(content), summary ? str(summary, 500) : null, actorId, reviewerId,
     approval, c.status === 'published' ? c.published_at : null]);
};

export const snapshotMissingVersions = () => withTx(async (db) => {
  const { rows } = await db.query(
    `SELECT c.id FROM health_conditions c
      WHERE NOT EXISTS (SELECT 1 FROM health_content_versions v WHERE v.condition_id = c.id)`);
  for (const r of rows) await snapshot(db, r.id, null, { summary: 'Initial version', approval: 'imported' });
  return rows.length;
});

const audit = (db, conditionId, actorId, action, metadata = {}) =>
  db.query('INSERT INTO health_content_audit_logs (condition_id, actor_id, action, metadata) VALUES ($1,$2,$3,$4)',
    [conditionId, actorId, action, JSON.stringify(metadata)]);

const writeChildren = async (db, id, b) => {
  if (b.sections !== undefined) {
    await db.query('DELETE FROM health_condition_sections WHERE condition_id = $1', [id]);
    const sorted = [...b.sections].sort((x, y) => SECTION_TYPES.indexOf(x.section_type) - SECTION_TYPES.indexOf(y.section_type));
    for (const [i, s] of sorted.entries()) {
      await db.query(
        `INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order) VALUES ($1,$2,$3,$4,$5)`,
        [id, s.section_type, str(s.title, 160) || SECTION_TITLES[s.section_type], str(s.content, 20000), i + 1]);
    }
  }
  if (b.aliases !== undefined) {
    await db.query('DELETE FROM health_condition_aliases WHERE condition_id = $1', [id]);
    for (const a of b.aliases) {
      await db.query('INSERT INTO health_condition_aliases (condition_id, alias) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, a.trim()]);
    }
  }
  if (b.references !== undefined) {
    await db.query('DELETE FROM health_condition_references WHERE condition_id = $1', [id]);
    for (const [i, r] of b.references.entries()) {
      await db.query(
        `INSERT INTO health_condition_references
           (condition_id, source_id, reference_title, reference_url, publication_date, access_date, attribution_text, licence_status, display_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (condition_id, reference_url) DO NOTHING`,
        [id, Number.isInteger(r.source_id) ? r.source_id : null, str(r.reference_title, 300), r.reference_url,
         optDate(r.publication_date), optDate(r.access_date), str(r.attribution_text, 500) || null, r.licence_status || 'unknown', i]);
    }
  }
  if (b.related !== undefined) {
    await db.query('DELETE FROM health_related_conditions WHERE condition_id = $1', [id]);
    for (const r of b.related) {
      if (r.condition_id === id) continue;
      await db.query(
        `INSERT INTO health_related_conditions (condition_id, related_condition_id, relationship_type, review_status)
         VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
        [id, r.condition_id, r.relationship_type || 'related', r.review_status || 'pending']);
    }
  }
};

const withTx = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') throw new HealthHubError(409, 'A condition with this slug already exists');
    if (err.code === '23503') throw new HealthHubError(400, 'Referenced category, source or condition does not exist');
    throw err;
  } finally {
    client.release();
  }
};

export const createCondition = (b, actorId) => withTx(async (db) => {
  const { rows } = await db.query(
    `INSERT INTO health_conditions
       (name, slug, short_description, category_id, featured, content_origin, legal_status, review_status,
        reviewed_by, last_reviewed_at, next_review_due_at, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'draft') RETURNING id`,
    [str(b.name, 200), b.slug || slugify(b.name), str(b.short_description, 500), b.category_id, !!b.featured,
     b.content_origin || 'original', b.legal_status || (b.content_origin && b.content_origin !== 'original' && b.content_origin !== 'external_link' ? 'pending' : 'not_required'),
     b.review_status || 'unreviewed', str(b.reviewed_by, 160) || null, b.last_reviewed_at || null, b.next_review_due_at || null]);
  const id = rows[0].id;
  await writeChildren(db, id, b);
  await audit(db, id, actorId, 'create', { name: b.name });
  await snapshot(db, id, actorId, { summary: b.change_summary || 'Created', approval: 'draft' });
  return getAdminCondition(id, db);
});

const LIVE = ['published', 'needs_update'];
const EDITABLE = ['name', 'slug', 'short_description', 'category_id', 'featured', 'content_origin', 'legal_status', 'review_status',
  'reviewed_by', 'last_reviewed_at', 'next_review_due_at', 'sections', 'aliases', 'references', 'related'];
const CONTENT_KEYS = ['name', 'short_description', 'sections', 'references', 'content_origin'];

// Writes fields (and child rows) onto the condition row itself.
const applyFields = async (db, cur, b) => {
  const id = cur.id;
  const sets = []; const params = [];
  const set = (col, val) => { params.push(val); sets.push(`${col} = $${params.length}`); };
  if (b.name !== undefined) set('name', str(b.name, 200));
  if (b.slug !== undefined) set('slug', b.slug);
  if (b.short_description !== undefined) set('short_description', str(b.short_description, 500));
  if (b.category_id !== undefined) set('category_id', b.category_id);
  if (b.featured !== undefined) set('featured', !!b.featured);
  if (b.content_origin !== undefined) set('content_origin', b.content_origin);
  if (b.legal_status !== undefined) set('legal_status', b.legal_status);
  if (b.review_status !== undefined) set('review_status', b.review_status);
  if (b.reviewed_by !== undefined) set('reviewed_by', str(b.reviewed_by, 160) || null);
  if (b.last_reviewed_at !== undefined) set('last_reviewed_at', b.last_reviewed_at || null);
  if (b.next_review_due_at !== undefined) set('next_review_due_at', b.next_review_due_at || null);
  if (CONTENT_KEYS.some((k) => b[k] !== undefined)) set('content_version', cur.content_version + 1);
  set('updated_at', new Date());
  params.push(id);
  await db.query(`UPDATE health_conditions SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
  await writeChildren(db, id, b);
};

// Edits to a live article are stored as a pending revision; the live row is untouched.
const saveRevision = async (db, cur, b, actorId) => {
  const fields = Object.fromEntries(Object.entries(b).filter(([k]) => EDITABLE.includes(k)));
  if (!Object.keys(fields).length) throw new HealthHubError(400, 'No editable fields supplied');
  const existing = (await db.query('SELECT payload FROM health_content_revisions WHERE condition_id = $1 FOR UPDATE', [cur.id])).rows[0];
  const payload = { ...(existing?.payload || {}), ...fields };
  // New content must be re-reviewed explicitly; a stale review never carries over.
  if (CONTENT_KEYS.some((k) => fields[k] !== undefined) && fields.review_status === undefined) payload.review_status = 'unreviewed';
  const summary = b.change_summary ? str(b.change_summary, 500) : null;
  await db.query(
    `INSERT INTO health_content_revisions (condition_id, payload, change_summary, status, editor_id)
     VALUES ($1,$2,$3,'draft',$4)
     ON CONFLICT (condition_id) DO UPDATE SET payload = $2, change_summary = COALESCE($3, health_content_revisions.change_summary),
       status = 'draft', reviewer_id = NULL, editor_id = $4, updated_at = NOW()`,
    [cur.id, JSON.stringify(payload), summary, actorId]);
  await audit(db, cur.id, actorId, 'revision:save', { fields: Object.keys(fields) });
  await db.query(
    `INSERT INTO health_content_versions (condition_id, version_number, status, content_snapshot, change_summary, editor_id, approval_status)
     VALUES ($1,$2,'revision',$3,$4,$5,'revision_draft')`,
    [cur.id, cur.content_version + 1, JSON.stringify(payload), summary || 'Revision saved (not live)', actorId]);
  return getAdminCondition(cur.id, db);
};

export const discardRevision = (id, actorId) => withTx(async (db) => {
  const { rowCount } = await db.query('DELETE FROM health_content_revisions WHERE condition_id = $1', [id]);
  if (!rowCount) throw new HealthHubError(404, 'No pending revision for this condition');
  await audit(db, id, actorId, 'revision:discard');
  return getAdminCondition(id, db);
});

export const updateCondition = (id, b, actorId) => withTx(async (db) => {
  const cur = (await db.query('SELECT * FROM health_conditions WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) throw new HealthHubError(404, 'Condition not found');
  if (LIVE.includes(cur.status)) return saveRevision(db, cur, b, actorId);

  await applyFields(db, cur, b);
  await audit(db, id, actorId, 'update', { fields: Object.keys(b) });
  await snapshot(db, id, actorId, { summary: b.change_summary || `Edited: ${Object.keys(b).filter((k) => k !== 'change_summary').join(', ')}`, approval: cur.status });
  return getAdminCondition(id, db);
});

// ── Publishing gate ──────────────────────────────────────────────────────────

export const checkPublishable = async (db, id, revision = null) => {
  let c = await getAdminCondition(id, db);
  const problems = [];
  if (revision) {
    // Judge the article as it would look after publishing, and demand a fresh review.
    c = {
      ...c, ...revision,
      references: (revision.references ?? c.references).map((r) => ({ ...r, licence_status: r.licence_status || 'unknown' })),
      sections: revision.sections ?? c.sections,
    };
    if (!revision.reviewed_by) problems.push('reviewer name (reviewed_by) must be set on this revision');
    if (!revision.last_reviewed_at) problems.push('last_reviewed_at must be set on this revision');
  }
  if (!c.short_description) problems.push('short description is missing');
  if (!c.sections.some((s) => s.section_type === 'overview')) problems.push('an overview section is required');
  if (c.sections.length < 2) problems.push('at least two sections are required');
  if (!c.references.length) problems.push('at least one reference is required');
  if (c.references.some((r) => r.licence_status === 'unknown')) problems.push('every reference needs a known licence status');
  if (c.review_status === 'unreviewed') problems.push('content must be reviewed (editorial or medical) before publication');
  if (!revision && !c.reviewed_by) problems.push('reviewer name (reviewed_by) is required');
  if (!revision && !c.last_reviewed_at) problems.push('last_reviewed_at is required');

  if (['licensed_adapted', 'permission_based'].includes(c.content_origin)) {
    if (c.legal_status !== 'verified') problems.push('legal verification is required for licensed or permission-based content');
    if (c.references.some((r) => !['licensed', 'permission_granted'].includes(r.licence_status))) {
      problems.push('licensed/permission-based content needs licensed or permission_granted references');
    }
  }
  const srcIds = c.references.map((r) => r.source_id).filter(Boolean);
  if (srcIds.length) {
    const { rows } = await db.query(`SELECT name FROM health_sources WHERE id = ANY($1) AND reuse_permission_status = 'denied'`, [srcIds]);
    if (rows.length) problems.push(`source reuse denied: ${rows.map((r) => r.name).join(', ')}`);
  }
  return problems;
};

// Owner decision (2026-12-10): a new topic the AI content pipeline finished (pipeline_status
// awaiting_clinical_approval) may go live before clinical review, marked "not yet reviewed".
// It must pass every publish check except the review ones, and it stays unreviewed: no
// reviewer name or review date is recorded, so the public page shows the warning banner and
// a later approval through the normal workflow is still required to remove it.
const REVIEW_PROBLEMS = new Set([
  'content must be reviewed (editorial or medical) before publication',
  'reviewer name (reviewed_by) is required',
  'last_reviewed_at is required',
]);
export const publishUnreviewedPipelineDraft = (id, actorId = null) => withTx(async (db) => {
  const cur = (await db.query('SELECT * FROM health_conditions WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) throw new HealthHubError(404, 'Condition not found');
  if (cur.status !== 'draft') throw new HealthHubError(409, `Condition is "${cur.status}", not a draft`);
  if (cur.review_status !== 'unreviewed') throw new HealthHubError(409, 'Only unreviewed pipeline drafts are published this way');
  const meta = (await db.query('SELECT pipeline_status FROM health_article_meta WHERE condition_id = $1', [id])).rows[0];
  if (meta?.pipeline_status !== 'awaiting_clinical_approval') throw new HealthHubError(409, 'Not a finished AI-pipeline draft');
  const problems = (await checkPublishable(db, id)).filter((p) => !REVIEW_PROBLEMS.has(p));
  if (problems.length) throw new HealthHubError(422, 'Draft is not ready to be published', problems);
  await db.query(
    `UPDATE health_conditions SET status = 'published', published_at = COALESCE(published_at, NOW()), updated_at = NOW()
      WHERE id = $1`, [id]);
  const note = 'Published before clinical review (owner decision); shown with a "not yet reviewed" warning';
  await audit(db, id, actorId, 'status:draft->published(unreviewed)', { note });
  await snapshot(db, id, actorId, { summary: note, approval: 'published_unreviewed' });
  return getAdminCondition(id, db);
});

// The approving admin's sign-off IS the review: approving records who approved and when, so no separate
// clinician fields have to be filled in. A review a person already recorded as "medically reviewed" is kept.
const reviewerName = async (db, actorId) => {
  const r = await db.query('SELECT name FROM "User" WHERE id = $1', [actorId]).catch(() => ({ rows: [] }));
  return str(r.rows[0]?.name, 120) || `Admin #${actorId}`;
};
const keepsClinicalReview = (status, by) => status === 'medically_reviewed' && !!by;

const REVISION_STEPS = { pending_review: ['draft', 'pending_review'], approved: ['pending_review', 'approved'], draft: [null, 'draft'] };

export const transitionCondition = (id, target, actorId, note, { requireNote = false } = {}) => withTx(async (db) => {
  if (requireNote && str(note, 500).length < 5) throw new HealthHubError(400, 'A reason of at least 5 characters is required');
  const cur = (await db.query('SELECT * FROM health_conditions WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) throw new HealthHubError(404, 'Condition not found');

  // Live articles change only through a reviewed revision (the live text stays as-is until publish).
  if (LIVE.includes(cur.status) && ['pending_review', 'approved', 'published', 'draft'].includes(target)) {
    const rev = (await db.query('SELECT * FROM health_content_revisions WHERE condition_id = $1 FOR UPDATE', [id])).rows[0];
    if (!rev) throw new HealthHubError(409, 'This article is live. Edit it first: changes are held as a revision until approved and published.');
    if (target === 'published') {
      if (rev.status !== 'approved') throw new HealthHubError(409, `Revision is "${rev.status}"; it must be approved before publishing`);
      const problems = await checkPublishable(db, id, rev.payload);
      if (problems.length) throw new HealthHubError(422, 'Revision is not ready to be published', problems);
      await applyFields(db, cur, rev.payload);
      await db.query(
        `UPDATE health_conditions SET status = 'published',
                next_review_due_at = COALESCE($2::timestamp, last_reviewed_at + INTERVAL '12 months') WHERE id = $1`,
        [id, rev.payload.next_review_due_at || null]);
      await db.query('DELETE FROM health_content_revisions WHERE condition_id = $1', [id]);
      await audit(db, id, actorId, 'revision:published', { from_version: cur.content_version });
      await snapshot(db, id, actorId, { summary: rev.change_summary || 'Revision published', approval: 'published', reviewerId: rev.reviewer_id || actorId });
      return getAdminCondition(id, db);
    }
    const [from, to] = REVISION_STEPS[target];
    if (from !== null && rev.status !== from) throw new HealthHubError(409, `Revision is "${rev.status}", cannot move to "${target}"`);
    if (from === null && rev.status === 'draft') throw new HealthHubError(409, 'Revision is already a draft');
    if (target === 'approved') {
      const p = { ...rev.payload };
      const status = p.review_status ?? cur.review_status;
      const by = p.reviewed_by ?? cur.reviewed_by;
      if (!keepsClinicalReview(status, by)) {
        p.review_status = status === 'unreviewed' ? 'editorial_reviewed' : status;
        p.reviewed_by = await reviewerName(db, actorId);
      }
      p.last_reviewed_at = new Date().toISOString().slice(0, 10);
      await db.query('UPDATE health_content_revisions SET payload = $2 WHERE condition_id = $1', [id, JSON.stringify(p)]);
    }
    await db.query('UPDATE health_content_revisions SET status = $2, reviewer_id = $3, updated_at = NOW() WHERE condition_id = $1',
      [id, to, target === 'approved' ? actorId : null]);
    await audit(db, id, actorId, `revision:${rev.status}->${to}`, note ? { note: str(note, 500) } : {});
    await db.query(
      `INSERT INTO health_content_versions (condition_id, version_number, status, content_snapshot, change_summary, editor_id, reviewer_id, approval_status)
       VALUES ($1,$2,'revision',$3,$4,$5,$6,$7)`,
      [id, cur.content_version + 1, JSON.stringify(rev.payload), note ? str(note, 500) : `Revision: ${rev.status} -> ${to}`, actorId,
       target === 'approved' ? actorId : null, `revision_${to}`]);
    return getAdminCondition(id, db);
  }

  if (!(TRANSITIONS[cur.status] || []).includes(target)) {
    throw new HealthHubError(409, `Cannot move a condition from "${cur.status}" to "${target}"`);
  }
  if (target === 'published') {
    const problems = await checkPublishable(db, id);
    if (problems.length) throw new HealthHubError(422, 'Condition is not ready to be published', problems);
    await db.query(
      `UPDATE health_conditions SET status = 'published', published_at = COALESCE(published_at, NOW()),
              next_review_due_at = COALESCE(next_review_due_at, last_reviewed_at + INTERVAL '12 months'),
              updated_at = NOW() WHERE id = $1`, [id]);
  } else {
    await db.query('UPDATE health_conditions SET status = $2, updated_at = NOW() WHERE id = $1', [id, target]);
  }
  if (target === 'approved') {
    const keep = keepsClinicalReview(cur.review_status, cur.reviewed_by);
    await db.query(
      `UPDATE health_conditions SET last_reviewed_at = NOW(),
              review_status = CASE WHEN $2 OR review_status <> 'unreviewed' THEN review_status ELSE 'editorial_reviewed' END,
              reviewed_by = CASE WHEN $2 THEN reviewed_by ELSE $3 END WHERE id = $1`,
      [id, keep, await reviewerName(db, actorId)]);
  }
  await audit(db, id, actorId, `status:${cur.status}->${target}`, note ? { note: str(note, 500) } : {});
  await snapshot(db, id, actorId, {
    summary: note || `Status: ${cur.status} -> ${target}`,
    approval: target,
    reviewerId: ['approved', 'published'].includes(target) ? actorId : null,
  });
  return getAdminCondition(id, db);
});

// ── Categories and sources ───────────────────────────────────────────────────

export const upsertCategory = async (id, b) => {
  const errors = [];
  if (!id || b.name !== undefined) if (str(b.name, 120).length < 2) errors.push('name is required');
  if (b.slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(b.slug)) errors.push('invalid slug');
  if (errors.length) throw new HealthHubError(400, 'Validation failed', errors);
  try {
    if (!id) {
      const { rows } = await pool.query(
        `INSERT INTO health_categories (name, slug, description, body_system, icon, parent_id, display_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [str(b.name, 120), b.slug || slugify(b.name), str(b.description, 1000) || null, str(b.body_system, 80) || null,
         str(b.icon, 40) || null, Number.isInteger(b.parent_id) ? b.parent_id : null, Number.isInteger(b.display_order) ? b.display_order : 0]);
      return rows[0];
    }
    const fields = { name: b.name, slug: b.slug, description: b.description, body_system: b.body_system, icon: b.icon,
                     parent_id: b.parent_id, display_order: b.display_order, is_active: b.is_active };
    const sets = []; const params = [];
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) { params.push(v); sets.push(`${k} = $${params.length}`); }
    if (!sets.length) throw new HealthHubError(400, 'No fields to update');
    params.push(id);
    const { rows } = await pool.query(`UPDATE health_categories SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`, params);
    if (!rows[0]) throw new HealthHubError(404, 'Category not found');
    return rows[0];
  } catch (err) {
    if (err.code === '23505') throw new HealthHubError(409, 'A category with this slug already exists');
    if (err.code === '23503') throw new HealthHubError(400, 'Parent category does not exist');
    throw err;
  }
};

export const listSources = async () => (await pool.query('SELECT * FROM health_sources ORDER BY name')).rows;

// Records the outcome of a legal/licensing review for a source.
export const updateSource = async (id, b) => {
  const enums = {
    commercial_reuse: ['unknown', 'allowed', 'conditional', 'not_allowed'],
    reuse_permission_status: ['needs_legal_review', 'approved', 'restricted', 'denied'],
  };
  const fields = ['licence_name', 'licence_url', 'commercial_reuse', 'reuse_permission_status', 'attribution_requirements',
                  'refresh_policy', 'terms_url', 'last_checked_at', 'is_active'];
  const sets = []; const params = [];
  for (const f of fields) {
    if (b[f] === undefined) continue;
    if (enums[f] && !enums[f].includes(b[f])) throw new HealthHubError(400, `${f} must be one of ${enums[f].join(', ')}`);
    params.push(b[f]); sets.push(`${f} = $${params.length}`);
  }
  if (!sets.length) throw new HealthHubError(400, 'No updatable fields supplied');
  params.push(id);
  const { rows } = await pool.query(`UPDATE health_sources SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`, params);
  if (!rows[0]) throw new HealthHubError(404, 'Source not found');
  return rows[0];
};

// ── Phase 2: history, review queue, source registry ──────────────────────────

export const listVersions = async (conditionId) =>
  (await pool.query(
    `SELECT id, version_number, status, change_summary, editor_id, reviewer_id, approval_status, created_at, published_at
       FROM health_content_versions WHERE condition_id = $1 ORDER BY id DESC LIMIT 200`, [conditionId])).rows;

export const getVersion = async (conditionId, versionId) =>
  (await pool.query('SELECT * FROM health_content_versions WHERE condition_id = $1 AND id = $2', [conditionId, versionId])).rows[0] || null;

/** Work the editorial team has to act on, derived from real statuses and dates. */
export const getReviewQueue = async () => {
  const cols = `c.id, c.name, c.slug, c.status, c.review_status, c.content_version, c.updated_at, c.next_review_due_at, cat.name AS category_name`;
  const from = 'FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id';
  const q = (where, order) => pool.query(`SELECT ${cols} ${from} WHERE ${where} ORDER BY ${order} LIMIT 100`).then((r) => r.rows);
  const [pending, approved, needsUpdate, overdue, drafts, counts] = await Promise.all([
    q("c.status = 'pending_review'", 'c.updated_at'),
    q("c.status = 'approved'", 'c.updated_at'),
    q("c.status = 'needs_update'", 'c.updated_at'),
    q("c.status = 'published' AND c.next_review_due_at IS NOT NULL AND c.next_review_due_at < NOW()", 'c.next_review_due_at'),
    q("c.status = 'draft'", 'c.updated_at DESC'),
    pool.query('SELECT status, COUNT(*)::int AS n FROM health_conditions GROUP BY status'),
  ]);
  const unreviewedLive = await q("c.status IN ('published','needs_update') AND c.review_status = 'unreviewed'", 'c.name');
  return { pending_review: pending, awaiting_publish: approved, needs_update: needsUpdate, review_overdue: overdue, drafts, unreviewed_live: unreviewedLive,
           counts: Object.fromEntries(counts.rows.map((r) => [r.status, r.n])) };
};

const SOURCE_TYPES = ['government', 'international_body', 'public_health_agency', 'academic', 'publisher', 'other'];
export const createSource = async (b) => {
  const errors = [];
  if (str(b.name, 160).length < 2) errors.push('name is required');
  if (!isHttpUrl(b.website_url)) errors.push('website_url must be a valid http(s) URL');
  if (b.source_type !== undefined && !SOURCE_TYPES.includes(b.source_type)) errors.push(`source_type must be one of ${SOURCE_TYPES.join(', ')}`);
  for (const k of ['licence_url', 'terms_url']) if (b[k] && !isHttpUrl(b[k])) errors.push(`${k} must be a valid http(s) URL`);
  if (errors.length) throw new HealthHubError(400, 'Validation failed', errors);
  try {
    // New sources always start as "needs legal review" with unknown commercial reuse.
    const { rows } = await pool.query(
      `INSERT INTO health_sources (name, website_url, source_type, api_available, api_notes, licence_name, licence_url,
                                    attribution_requirements, refresh_policy, terms_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [str(b.name, 160), b.website_url, b.source_type || 'other', !!b.api_available, str(b.api_notes, 1000) || null,
       str(b.licence_name, 160) || null, b.licence_url || null, str(b.attribution_requirements, 1000) || null,
       str(b.refresh_policy, 1000) || null, b.terms_url || null]);
    return rows[0];
  } catch (err) {
    if (err.code === '23505') throw new HealthHubError(409, 'A source with this name already exists');
    throw err;
  }
};

// ── Phase 3: rollback ────────────────────────────────────────────────────────

const ROLLBACK_FIELDS = ['name', 'short_description', 'category_id', 'featured', 'content_origin', 'legal_status', 'sections', 'aliases', 'references', 'related'];

/**
 * Restores the content of an earlier version.
 * - It is a NEW change, never a deletion: history is kept and the rollback itself is recorded as a version.
 * - On a live article it becomes a pending revision, so the public text stays as it is until the restored
 *   content is re-reviewed, approved and published like any other edit.
 * - The slug (public URL) and review fields are not restored: restored text always needs a fresh review.
 */
export const rollbackToVersion = (id, versionId, actorId, note) => withTx(async (db) => {
  if (str(note, 500).length < 5) throw new HealthHubError(400, 'A reason of at least 5 characters is required');
  const cur = (await db.query('SELECT * FROM health_conditions WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) throw new HealthHubError(404, 'Condition not found');
  const v = (await db.query('SELECT * FROM health_content_versions WHERE id = $1 AND condition_id = $2', [versionId, id])).rows[0];
  if (!v) throw new HealthHubError(404, 'Version not found');
  if (v.status === 'revision') throw new HealthHubError(409, 'Only full versions can be restored, not unpublished revisions');
  const snap = v.content_snapshot;
  if (!snap?.sections?.length) throw new HealthHubError(409, 'This version has no restorable content');

  const payload = {};
  for (const k of ROLLBACK_FIELDS) if (snap[k] !== undefined) payload[k] = snap[k];
  payload.references = (payload.references || []).map((r) => ({
    source_id: Number.isInteger(r.source_id) ? r.source_id : null, reference_title: r.reference_title, reference_url: r.reference_url,
    publication_date: optDate(r.publication_date), access_date: optDate(r.access_date),
    attribution_text: r.attribution_text || null, licence_status: r.licence_status || 'unknown',
  }));
  payload.sections = payload.sections.map((s) => ({ section_type: s.section_type, title: s.title, content: s.content }));
  // Drop related articles that no longer exist rather than failing the whole restore.
  const relIds = (payload.related || []).map((r) => r.condition_id);
  const still = new Set(relIds.length ? (await db.query('SELECT id FROM health_conditions WHERE id = ANY($1)', [relIds])).rows.map((r) => r.id) : []);
  payload.related = (payload.related || []).filter((r) => still.has(r.condition_id))
    .map((r) => ({ condition_id: r.condition_id, relationship_type: r.relationship_type, review_status: r.review_status }));
  const cat = await db.query('SELECT 1 FROM health_categories WHERE id = $1', [payload.category_id]);
  if (!cat.rowCount) delete payload.category_id;
  const errors = validateConditionPayload(payload, { partial: true });
  if (errors.length) throw new HealthHubError(409, 'This version can no longer be restored as it is', errors);

  const summary = `Rolled back to version ${v.version_number}: ${str(note, 400)}`;
  // Restored content must be reviewed again before it can go live.
  const restored = { ...payload, review_status: 'unreviewed', reviewed_by: null, last_reviewed_at: null, change_summary: summary };
  await audit(db, id, actorId, 'rollback', { to_version_id: versionId, to_version: v.version_number, note: str(note, 500) });
  if (LIVE.includes(cur.status)) return saveRevision(db, cur, restored, actorId);

  await applyFields(db, cur, restored);
  // A draft that was awaiting review or approval changed under the reviewer: send it back to draft.
  if (['pending_review', 'approved'].includes(cur.status)) await db.query(`UPDATE health_conditions SET status = 'draft' WHERE id = $1`, [id]);
  await snapshot(db, id, actorId, { summary, approval: 'rollback' });
  return getAdminCondition(id, db);
});

// ── Admin acceptance of live articles that were published without a review ──

const acceptOne = async (db, id, actorId, who) => {
  const cur = (await db.query('SELECT * FROM health_conditions WHERE id = $1 FOR UPDATE', [id])).rows[0];
  if (!cur) throw new HealthHubError(404, 'Condition not found');
  if (!LIVE.includes(cur.status)) throw new HealthHubError(409, 'Only live articles can be accepted this way');
  if (cur.review_status !== 'unreviewed') throw new HealthHubError(409, 'This article already has a recorded review');
  const rev = (await db.query('SELECT 1 FROM health_content_revisions WHERE condition_id = $1', [id])).rowCount;
  if (rev) throw new HealthHubError(409, 'This article has a pending revision: approve the revision instead');
  await db.query(
    `UPDATE health_conditions SET review_status = 'editorial_reviewed', reviewed_by = $2, last_reviewed_at = NOW(),
            next_review_due_at = NOW() + INTERVAL '12 months', updated_at = NOW() WHERE id = $1`, [id, who]);
  await audit(db, id, actorId, 'review:accepted', { by: who, level: 'editorial_reviewed' });
  await snapshot(db, id, actorId, { summary: `Review accepted by admin (${who})`, approval: 'review_accepted', reviewerId: actorId });
};

/** Admin records an editorial review for one live, unreviewed article. */
export const acceptReview = (id, actorId) => withTx(async (db) => {
  await acceptOne(db, id, actorId, await reviewerName(db, actorId));
  return getAdminCondition(id, db);
});

/** Admin records an editorial review for every live, unreviewed article that has no pending revision. */
export const acceptAllReviews = (actorId) => withTx(async (db) => {
  const who = await reviewerName(db, actorId);
  const { rows } = await db.query(
    `SELECT c.id FROM health_conditions c
      WHERE c.status = ANY($1) AND c.review_status = 'unreviewed'
        AND NOT EXISTS (SELECT 1 FROM health_content_revisions r WHERE r.condition_id = c.id) ORDER BY c.id`, [LIVE]);
  for (const r of rows) await acceptOne(db, r.id, actorId, who);
  return { accepted: rows.length, by: who };
});
