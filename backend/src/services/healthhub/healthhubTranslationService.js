import { pool } from '../../config/db.js';
import { HealthHubError, SECTION_TYPES } from './healthhubAdminService.js';

// Phase 4: multilingual-ready content.
// English lives in health_conditions. Every other language is a separate translation that
//  - is written against a specific English version (source_version),
//  - is shown to readers only when published, signed off by a named reviewer, AND still based on the
//    current English version, so a stale translation can never contradict updated medical content.
// Anything else falls back to English, and the response says so.

const LANG_RE = /^[a-z]{2,3}$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export const parseLang = (v) => {
  const l = String(v || '').toLowerCase();
  return LANG_RE.test(l) ? l : null;
};

const validate = (b) => {
  const errors = [];
  if (str(b.name, 200).length < 2) errors.push('name is required');
  if (str(b.short_description, 500).length < 10) errors.push('short_description is required (10-500 chars)');
  if (str(b.translated_by, 160).length < 2) errors.push('translated_by (who translated it) is required');
  if (!Array.isArray(b.sections) || !b.sections.length) errors.push('sections are required');
  const seen = new Set();
  for (const s of Array.isArray(b.sections) ? b.sections : []) {
    if (!SECTION_TYPES.includes(s?.section_type)) errors.push(`invalid section_type "${s?.section_type}"`);
    else if (seen.has(s.section_type)) errors.push(`duplicate section "${s.section_type}"`);
    else seen.add(s.section_type);
    if (str(s?.content, 20000).length === 0) errors.push(`section "${s?.section_type}" has empty content`);
    if (str(s?.title, 160).length === 0) errors.push(`section "${s?.section_type}" needs a translated title`);
  }
  return errors;
};

const audit = (db, conditionId, actorId, action, metadata) =>
  db.query('INSERT INTO health_content_audit_logs (condition_id, actor_id, action, metadata) VALUES ($1,$2,$3,$4)',
    [conditionId, actorId, action, JSON.stringify(metadata)]);

export const listTranslations = async (conditionId) =>
  (await pool.query(
    `SELECT t.id, t.language, t.name, t.status, t.source_version, t.translated_by, t.reviewed_by, t.reviewed_at, t.updated_at,
            (t.source_version = c.content_version) AS up_to_date
       FROM health_condition_translations t JOIN health_conditions c ON c.id = t.condition_id
      WHERE t.condition_id = $1 ORDER BY t.language`, [conditionId])).rows;

export const getTranslation = async (conditionId, lang) =>
  (await pool.query('SELECT * FROM health_condition_translations WHERE condition_id = $1 AND language = $2', [conditionId, lang])).rows[0] || null;

/** Saves a translation as a draft against the current English version. Editing never leaves a translation published. */
export const saveTranslation = async (conditionId, lang, b, actorId) => {
  if (!parseLang(lang) || lang === 'en') throw new HealthHubError(400, 'language must be a 2-3 letter code other than "en"');
  const errors = validate(b || {});
  if (errors.length) throw new HealthHubError(400, 'Validation failed', errors);
  const c = (await pool.query('SELECT id, content_version FROM health_conditions WHERE id = $1', [conditionId])).rows[0];
  if (!c) throw new HealthHubError(404, 'Condition not found');
  const sections = b.sections.map((s) => ({ section_type: s.section_type, title: str(s.title, 160), content: str(s.content, 20000) }));
  const { rows } = await pool.query(
    `INSERT INTO health_condition_translations (condition_id, language, name, short_description, sections, source_version, translated_by, editor_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (condition_id, language) DO UPDATE SET
       name = $3, short_description = $4, sections = $5, source_version = $6, translated_by = $7, editor_id = $8,
       status = 'draft', reviewed_by = NULL, reviewed_at = NULL, updated_at = NOW()
     RETURNING *`,
    [conditionId, lang, str(b.name, 200), str(b.short_description, 500), JSON.stringify(sections), c.content_version, str(b.translated_by, 160), actorId]);
  await audit(pool, conditionId, actorId, 'translation:save', { language: lang, source_version: c.content_version });
  return rows[0];
};

export const publishTranslation = async (conditionId, lang, reviewedBy, actorId) => {
  if (str(reviewedBy, 160).length < 2) throw new HealthHubError(400, 'reviewed_by (the fluent medical reviewer) is required');
  const t = await getTranslation(conditionId, lang);
  if (!t) throw new HealthHubError(404, 'Translation not found');
  const c = (await pool.query('SELECT content_version FROM health_conditions WHERE id = $1', [conditionId])).rows[0];
  if (t.source_version !== c.content_version) {
    throw new HealthHubError(409, `This translation was made from English version ${t.source_version}, but the article is now version ${c.content_version}. Update the translation first.`);
  }
  const { rows } = await pool.query(
    `UPDATE health_condition_translations SET status = 'published', reviewed_by = $3, reviewed_at = NOW(), updated_at = NOW()
      WHERE condition_id = $1 AND language = $2 RETURNING *`, [conditionId, lang, str(reviewedBy, 160)]);
  await audit(pool, conditionId, actorId, 'translation:publish', { language: lang, reviewed_by: str(reviewedBy, 160) });
  return rows[0];
};

export const unpublishTranslation = async (conditionId, lang, actorId) => {
  const { rows } = await pool.query(
    `UPDATE health_condition_translations SET status = 'draft', updated_at = NOW() WHERE condition_id = $1 AND language = $2 RETURNING *`, [conditionId, lang]);
  if (!rows[0]) throw new HealthHubError(404, 'Translation not found');
  await audit(pool, conditionId, actorId, 'translation:unpublish', { language: lang });
  return rows[0];
};

/** Languages a reader can switch to for this article right now. */
export const availableLanguages = async (conditionId) =>
  (await pool.query(
    `SELECT t.language FROM health_condition_translations t JOIN health_conditions c ON c.id = t.condition_id
      WHERE t.condition_id = $1 AND t.status = 'published' AND t.reviewed_by IS NOT NULL AND t.source_version = c.content_version
      ORDER BY t.language`, [conditionId])).rows.map((r) => r.language);

/** Returns the public article in the requested language when a valid translation exists, otherwise English. */
export const withLanguage = async (condition, requested) => {
  // Translations were made from the live text; they do not match an unreviewed revision shown in its place.
  const available = condition.showing_unreviewed_revision ? [] : await availableLanguages(condition.id);
  const base = { ...condition, language: 'en', available_languages: ['en', ...available] };
  const lang = parseLang(requested);
  if (!lang || lang === 'en') return base;
  if (!available.includes(lang)) return { ...base, requested_language: lang, translation_unavailable: true };
  const t = await getTranslation(condition.id, lang);
  const byType = new Map(t.sections.map((s) => [s.section_type, s]));
  return {
    ...base, language: lang, name: t.name, short_description: t.short_description,
    // Keep English section order and any English-only sections out: a translation covers what it contains.
    sections: condition.sections.filter((s) => byType.has(s.section_type)).map((s) => ({ ...s, ...byType.get(s.section_type), title: byType.get(s.section_type).title })),
    translation: { translated_by: t.translated_by, reviewed_by: t.reviewed_by, reviewed_at: t.reviewed_at },
  };
};
