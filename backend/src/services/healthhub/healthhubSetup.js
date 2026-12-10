import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../../config/db.js';
import { CATEGORIES, SOURCES, CONDITIONS } from '../../data/healthhubContent.js';
import { MORE_CONDITIONS } from '../../data/healthhubContentMore.js';
import { MORE_CONDITIONS_2 } from '../../data/healthhubContentMore2.js';
import { MORE_CONDITIONS_3 } from '../../data/healthhubContentMore3.js';
import { importContent } from './healthhubContentSync.js';

const ALL_MORE = [...MORE_CONDITIONS, ...MORE_CONDITIONS_2, ...MORE_CONDITIONS_3];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_FILE = path.resolve(__dirname, '../../db/healthhub.sql');

// Idempotent: creates tables if missing. Existing data is never modified.
export const applyHealthHubSchema = async () => {
  const sql = fs.readFileSync(SCHEMA_FILE, 'utf8');
  await pool.query(sql);
};

const SECTION_ORDER = ['overview', 'symptoms', 'causes', 'risk_factors', 'types', 'diagnosis',
                       'treatment', 'complications', 'prevention', 'when_to_seek_care'];

// Inserts one article (published, review_status 'unreviewed') with its sections, aliases and reference links.
const insertArticle = async (client, c, cats, srcs) => {
  const ins = await client.query(
    `INSERT INTO health_conditions
       (name, slug, short_description, category_id, status, featured, content_origin,
        legal_status, review_status, published_at)
     VALUES ($1,$2,$3,$4,'published',$5,'original','not_required','unreviewed', NOW())
     RETURNING id`,
    [c.name, c.slug, c.short, cats.get(c.category), c.featured]
  );
  const id = ins.rows[0].id;
  let pos = 0;
  for (const type of SECTION_ORDER) {
    const content = c.sections[type];
    if (!content) continue;
    await client.query(
      `INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order)
       VALUES ($1,$2,$3,$4,$5)`,
      [id, type, SECTION_TITLES[type], content, ++pos]
    );
  }
  for (const alias of c.aliases || []) {
    await client.query(
      `INSERT INTO health_condition_aliases (condition_id, alias) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [id, alias]
    );
  }
  for (const [n, [source, title, url]] of c.refs.entries()) {
    await client.query(
      `INSERT INTO health_condition_references
         (condition_id, source_id, reference_title, reference_url, access_date, attribution_text,
          licence_status, display_order)
       VALUES ($1,$2,$3,$4,CURRENT_DATE,$5,'link_only',$6) ON CONFLICT DO NOTHING`,
      [id, srcs.get(source) ?? null, title, url,
       `Further reading: ${source}. MediRaksha's text is independently written; this is a link, not reproduced content.`, n]
    );
  }
  return id;
};

// Seeds reference data (categories, source registry) when absent, and the
// initial articles ONLY into an empty library, so editorial changes or
// deletions made later are never overwritten by a restart.
export const seedHealthHub = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const [i, c] of CATEGORIES.entries()) {
      await client.query(
        `INSERT INTO health_categories (name, slug, description, body_system, icon, display_order)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (slug) DO NOTHING`,
        [c.name, c.slug, c.description, c.body_system, c.icon, i + 1]
      );
    }

    for (const s of SOURCES) {
      await client.query(
        `INSERT INTO health_sources
           (name, website_url, source_type, api_available, api_notes, licence_name, licence_url,
            commercial_reuse, attribution_requirements, refresh_policy, terms_url)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (name) DO NOTHING`,
        [s.name, s.website_url, s.source_type, s.api_available, s.api_notes, s.licence_name,
         s.licence_url, s.commercial_reuse, s.attribution_requirements, s.refresh_policy, s.terms_url]
      );
    }

    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM health_conditions');
    if (rows[0].n === 0) {
      const cats = new Map((await client.query('SELECT id, slug FROM health_categories')).rows.map((r) => [r.slug, r.id]));
      const srcs = new Map((await client.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));
      const ids = new Map();

      for (const c of CONDITIONS) ids.set(c.slug, await insertArticle(client, c, cats, srcs));

      for (const c of CONDITIONS) {
        for (const [relSlug, type] of c.related || []) {
          const a = ids.get(c.slug), b = ids.get(relSlug);
          if (!a || !b) continue;
          for (const [x, y] of [[a, b], [b, a]]) {
            await client.query(
              `INSERT INTO health_related_conditions (condition_id, related_condition_id, relationship_type, review_status)
               VALUES ($1,$2,$3,'approved') ON CONFLICT DO NOTHING`,
              [x, y, type]
            );
          }
        }
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};


// Adds any bundled article whose slug is not in the library yet. Existing articles (including ones an editor has
// changed or archived) are never touched, so this is safe to run on every start and on a live library.
export const seedMoreConditions = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cats = new Map((await client.query('SELECT id, slug FROM health_categories')).rows.map((r) => [r.slug, r.id]));
    const srcs = new Map((await client.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));
    const have = new Set((await client.query('SELECT slug FROM health_conditions')).rows.map((r) => r.slug));
    const added = new Map();
    for (const c of ALL_MORE) {
      if (have.has(c.slug) || !cats.has(c.category)) continue;
      added.set(c.slug, await insertArticle(client, c, cats, srcs));
    }
    const idOf = async (slug) => added.get(slug) ?? (await client.query('SELECT id FROM health_conditions WHERE slug = $1', [slug])).rows[0]?.id;
    for (const c of ALL_MORE) {
      if (!added.has(c.slug)) continue;
      for (const [relSlug, type] of c.related || []) {
        const a = added.get(c.slug); const b = await idOf(relSlug);
        if (!a || !b) continue;
        for (const [x, y] of [[a, b], [b, a]]) {
          await client.query(
            `INSERT INTO health_related_conditions (condition_id, related_condition_id, relationship_type, review_status)
             VALUES ($1,$2,$3,'approved') ON CONFLICT DO NOTHING`, [x, y, type]);
        }
      }
    }
    await client.query('COMMIT');
    return added.size;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const SECTION_TITLES = Object.freeze({
  overview: 'Overview',
  understanding: 'Understanding the condition',
  symptoms: 'Symptoms',
  causes: 'Causes',
  risk_factors: 'Risk factors',
  types: 'Types',
  diagnosis: 'Diagnosis',
  treatment: 'Treatment',
  complications: 'Complications',
  prevention: 'Prevention',
  living_with: 'Living with the condition',
  when_to_seek_care: 'When to seek medical attention',
  faq: 'Frequently asked questions',
});

// Called once at startup. Failure is logged and must never stop the server.
// Every article gets a starting history entry (idempotent). Dynamic import avoids a module cycle.
// Official Indian programme pages, linked (never copied) as further reading on the matching articles.
// Each was checked to load. They are also watched by the source monitor, so a change raises a review task.
const MOHFW = 'Ministry of Health and Family Welfare, India (MoHFW)';
const NCVBDC = (id, lid) => `https://ncvbdc.mohfw.gov.in/index1.php?lang=1&level=1&sublinkid=${id}&lid=${lid}`;
export const INDIA_LINKS = [
  ['dengue', 'NCVBDC: Dengue (National Centre for Vector Borne Diseases Control)', NCVBDC(5776, 3690)],
  ['malaria', 'NCVBDC: Malaria (National Centre for Vector Borne Diseases Control)', NCVBDC(5784, 3689)],
  ['chikungunya', 'NCVBDC: Chikungunya (National Centre for Vector Borne Diseases Control)', NCVBDC(5772, 3694)],
  ['japanese-encephalitis', 'NCVBDC: Japanese Encephalitis (National Centre for Vector Borne Diseases Control)', NCVBDC(5773, 3693)],
  ['leishmaniasis-kala-azar', 'NCVBDC: Kala-azar (National Centre for Vector Borne Diseases Control)', NCVBDC(5774, 3692)],
  ['lymphatic-filariasis', 'NCVBDC: Filaria (National Centre for Vector Borne Diseases Control)', NCVBDC(5777, 3691)],
  ['tuberculosis', 'Central TB Division, Government of India', 'https://tbcindia.mohfw.gov.in/'],
  ['rabies', 'National Rabies Control Programme, Government of India', 'https://rabiesfreeindia.mohfw.gov.in/'],
  ['influenza', 'NCDC: Seasonal Influenza (National Centre for Disease Control)', 'https://ncdc.mohfw.gov.in/includes/Health_Information/seasonalinfluenza.php'],
];

/** Adds the Indian programme links above to articles that exist and do not have them yet. Safe to repeat. */
export const seedIndiaReferences = async () => {
  const src = (await pool.query('SELECT id FROM health_sources WHERE name = $1', [MOHFW])).rows[0]?.id ?? null;
  let added = 0;
  for (const [slug, title, url] of INDIA_LINKS) {
    const c = (await pool.query('SELECT id FROM health_conditions WHERE slug = $1', [slug])).rows[0];
    if (!c) continue;
    const has = (await pool.query('SELECT 1 FROM health_condition_references WHERE condition_id = $1 AND reference_url = $2', [c.id, url])).rowCount;
    if (has) continue;
    const n = (await pool.query('SELECT COALESCE(MIN(display_order), 1) - 1 AS n FROM health_condition_references WHERE condition_id = $1', [c.id])).rows[0].n;
    await pool.query(
      `INSERT INTO health_condition_references (condition_id, source_id, reference_title, reference_url, access_date, attribution_text, licence_status, display_order)
       VALUES ($1,$2,$3,$4,CURRENT_DATE,$5,'link_only',$6)`,
      [c.id, src, title, url, 'Official Indian programme page. The text on this site is independently written; this is a link, not reproduced content.', n]);
    added++;
  }
  return added;
};

export { importContent };

export const backfillVersions = async () => {
  const { snapshotMissingVersions } = await import('./healthhubAdminService.js');
  return snapshotMissingVersions();
};

export const initHealthHub = async () => {
  try {
    await applyHealthHubSchema();
    await seedHealthHub();
    await seedMoreConditions();
    await seedIndiaReferences();
    await importContent();
    await backfillVersions();
    console.log('HealthHub schema and content ready.');
  } catch (err) {
    console.error('HealthHub setup failed:', err.message);
  }
};
