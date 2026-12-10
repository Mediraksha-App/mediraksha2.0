import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pool } from '../../../config/db.js';
import { getAdminCondition, updateCondition } from '../healthhubAdminService.js';
import { PATHS, SECTION_KEYS } from './config.js';
import { overlapRatio } from './text.js';

// Phase 8: hands a finished article to the EXISTING HealthHub editorial workflow.
//   * A live article is never overwritten: the new text is stored as a pending revision (health_content_revisions),
//     exactly like an edit made in the admin editor. The public page keeps showing the current text.
//   * It stays "unreviewed". Only a person using the existing approve / publish actions can make it public.
//   * A revision that a human started is never replaced. The only exception is a MACHINE draft nobody has touched: the
//     older auto-drafting service writes "Drafted automatically ..." revisions with no editor. If such a revision has no
//     editor or reviewer, is still a plain draft and has never been edited since it was created, the pipeline's newer
//     article replaces it and the old text is first copied to content-pipeline/superseded-revisions/.
export const AI_MARK = 'AI content pipeline';
export const AUTO_DRAFT_MARK = 'Drafted automatically';

/** True for an auto-drafted revision that no person has opened, edited, assigned or reviewed. */
export const isUntouchedMachineDraft = async (conditionId) => {
  const r = (await pool.query(
    `SELECT payload, change_summary, status, editor_id, reviewer_id, created_at, updated_at FROM health_content_revisions WHERE condition_id = $1`, [conditionId])).rows[0];
  if (!r || !String(r.change_summary || '').startsWith(AUTO_DRAFT_MARK)) return null;
  if (r.status !== 'draft' || r.editor_id != null || r.reviewer_id != null) return null;
  if (new Date(r.updated_at).getTime() !== new Date(r.created_at).getTime()) return null;
  return r;
};

export const contentHash = (article, references) => crypto.createHash('sha256')
  .update(JSON.stringify([article.short_description, article.sections, references.map((r) => r.reference_url).sort()])).digest('hex').slice(0, 16);

export const loadCondition = async (slug) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.name, c.slug, c.status, cat.slug AS category FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id WHERE c.slug = $1`, [slug]);
  return rows[0] || null;
};

export const relatedCandidates = async (inv, limit = 70) => {
  const { rows } = await pool.query(
    `SELECT c.slug, c.name, cat.slug AS category FROM health_conditions c JOIN health_categories cat ON cat.id = c.category_id
      WHERE c.slug <> $1 AND c.status IN ('published','needs_update') ORDER BY (cat.slug = $2) DESC, c.name LIMIT $3`, [inv.slug, inv.category, limit]);
  return rows;
};

/** Other live articles that share more than a quarter of their 8-word phrases with this article (accidental duplicates). */
export const findNearDuplicates = async (inv, text) => {
  const { rows } = await pool.query(
    `SELECT c.slug, string_agg(s.content, ' ') AS body FROM health_conditions c
       JOIN health_condition_sections s ON s.condition_id = c.id WHERE c.slug <> $1 GROUP BY c.slug`, [inv.slug]);
  return rows.filter((r) => overlapRatio(text, r.body, 8) > 0.25).map((r) => r.slug);
};

const sourceIds = async () => new Map((await pool.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));

export const saveForReview = async (inv, { article, references, seo, qa, claimMap }) => {
  const cur = await getAdminCondition(inv.condition_id);
  if (!cur) throw new Error('condition no longer exists');
  const hash = contentHash(article, references);
  const meta = (await pool.query('SELECT quality FROM health_article_meta WHERE condition_id = $1', [cur.id])).rows[0];
  if (meta?.quality?.content_hash === hash && cur.pending_revision?.change_summary?.startsWith(AI_MARK)) return { saved: false, reason: 'identical content already saved', hash };
  const pend = cur.pending_revision;
  let superseded = false;
  if (pend && !String(pend.change_summary || '').startsWith(AI_MARK)) {
    const machine = await isUntouchedMachineDraft(cur.id);
    if (!machine) return { saved: false, manual: `a revision started by an editor is pending (${pend.change_summary || 'no summary'}); not replaced`, hash };
    const dir = path.join(PATHS.root, 'superseded-revisions'); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${cur.slug || inv.slug}-${machine.created_at.toISOString().slice(0, 10)}.json`), JSON.stringify(machine, null, 2));
    superseded = true;
  }
  const ids = await sourceIds();
  const sections = SECTION_KEYS.filter((k) => article.sections[k]).map((k) => ({ section_type: k, content: article.sections[k] }));
  const existingAliases = cur.aliases || [];
  const lower = new Set([cur.name.toLowerCase(), ...existingAliases.map((a) => a.toLowerCase())]);
  const aliases = [...existingAliases, ...(article.aliases || []).filter((a) => typeof a === 'string' && a.trim().length > 1 && a.length < 100 && !lower.has(a.toLowerCase()))].slice(0, 14);
  const refs = references.map((r, i) => ({
    source_id: r.source_id ?? ids.get(r.source_label) ?? null, reference_title: r.reference_title, reference_url: r.reference_url,
    publication_date: r.publication_date || null, access_date: r.access_date || null, attribution_text: r.attribution_text || null,
    licence_status: r.licence_status || 'link_only', display_order: i,
  }));
  // Related articles: keep every existing link as it is, add new suggestions as "pending" (an editor approves them).
  const slugToId = new Map((await pool.query('SELECT id, slug FROM health_conditions WHERE slug = ANY($1)', [seo.related_slugs || []])).rows.map((r) => [r.slug, r.id]));
  const have = new Set(cur.related.map((r) => r.condition_id));
  const related = [...cur.related.map((r) => ({ condition_id: r.condition_id, relationship_type: r.relationship_type, review_status: r.review_status })),
    ...[...slugToId.values()].filter((id) => id !== cur.id && !have.has(id)).map((id) => ({ condition_id: id, relationship_type: 'related', review_status: 'pending' }))];
  const summary = `${AI_MARK}: expanded article (quality ${qa.overall}/100, ${qa.words} words). AI-screened only - needs clinical review before publication.`;
  await updateCondition(cur.id, { short_description: article.short_description, sections, aliases, references: refs, related, change_summary: summary }, null);
  const quality = { ...qa, content_hash: hash };
  await pool.query(
    `INSERT INTO health_article_meta (condition_id, seo_title, meta_description, keywords, reading_minutes, pipeline_status, quality, claim_map, pipeline_run_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,'awaiting_clinical_approval',$6,$7,NOW(),NOW())
     ON CONFLICT (condition_id) DO UPDATE SET seo_title=$2, meta_description=$3, keywords=$4, reading_minutes=$5, pipeline_status='awaiting_clinical_approval',
       quality=$6, claim_map=$7, pipeline_run_at=NOW(), updated_at=NOW()`,
    [cur.id, seo.seo_title, seo.meta_description, seo.keywords || [], qa.reading_minutes, JSON.stringify(quality), JSON.stringify(claimMap)]);
  return { saved: true, as: ['published', 'needs_update'].includes(cur.status) ? 'pending_revision' : 'draft', hash, superseded_machine_draft: superseded };
};
