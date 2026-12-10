import { pool } from '../../../config/db.js';
import { normName } from '../healthhubCatalogService.js';
import { slugify, createCondition } from '../healthhubAdminService.js';
import { PATHS } from './config.js';
import { atomicWrite } from './state.js';
import { toCsv, todayIso } from './text.js';

// Turns source-catalog topics that have NO article yet into DRAFT conditions (never public) so the pipeline can write them.
// Only topics covered by at least two different official sources are adopted: with fewer, claims cannot be cross-checked.
// Topics with a single source are listed in SINGLE_SOURCE_TOPICS.csv instead of being written at lower trust.

const GROUP_TO_CATEGORY = {
  'Infections': 'infectious', 'Bones, Joints and Muscles': 'musculoskeletal', 'Mental Health and Behavior': 'mental-health',
  'Substance Use and Disorders': 'mental-health', 'Blood, Heart and Circulation': 'cardiovascular', 'Immune System': 'blood',
  'Lungs and Breathing': 'respiratory', 'Diabetes Mellitus': 'endocrine', 'Metabolic Problems': 'endocrine', 'Endocrine System': 'endocrine',
  'Digestive System': 'digestive', 'Female Reproductive System': 'reproductive', 'Male Reproductive System': 'reproductive',
  'Brain and Nerves': 'neurological', 'Ear, Nose and Throat': 'ent', 'Cancers': 'cancer', 'Mouth and Teeth': 'ent',
  'Eyes and Vision': 'eye', 'Skin, Hair and Nails': 'skin', 'Kidneys and Urinary System': 'kidney-urinary', 'Genetics/Birth Defects': null,
};
const KEYWORD = [[/cancer|carcinoma|lymphoma|leuk|tumou?r|melanoma|sarcoma/i, 'cancer'], [/anaemia|anemia|thalass|sickle|haemo|hemo|clot|thrombo/i, 'blood'],
  [/skin|rash|eczema|derm|nail|hair|wart|blister|callus|corn|birthmark/i, 'skin'], [/eye|retina|vision|cataract|glaucoma/i, 'eye'],
  [/kidney|renal|bladder|urin/i, 'kidney-urinary'], [/heart|cardio|arter|vein|vascul|aneurysm/i, 'cardiovascular'], [/brain|nerve|palsy|neuro|spinal|epilep/i, 'neurological'],
  [/bone|joint|muscle|spine|arthr|tendon|bursitis|spondyl/i, 'musculoskeletal']];

export const pickCategory = (name, groups) => {
  for (const g of groups || []) if (GROUP_TO_CATEGORY[g]) return { slug: GROUP_TO_CATEGORY[g], guessed: false };
  for (const [re, c] of KEYWORD) if (re.test(name)) return { slug: c, guessed: true };
  return { slug: 'infectious', guessed: true };
};

export const planAdoption = async () => {
  const known = new Set((await pool.query(
    `SELECT name AS n FROM health_conditions UNION SELECT alias FROM health_condition_aliases`)).rows.map((r) => normName(r.n)));
  const rows = (await pool.query(
    `SELECT id, source_key, title, url, aliases, topic_groups FROM health_source_catalog WHERE status = 'new' AND condition_id IS NULL ORDER BY source_key, title`)).rows;
  const groups = new Map();
  for (const r of rows) {
    const k = normName(r.title);
    if (!k || known.has(k)) continue;
    (groups.get(k) || groups.set(k, []).get(k)).push(r);
  }
  const eligible = []; const single = [];
  for (const [, v] of groups) {
    const keys = new Set(v.map((x) => x.source_key));
    // Needs two organisations, and at least one of them a condition-focused page (not only a broad WHO topic).
    if (keys.size >= 2 && (keys.has('nhs') || keys.has('medlineplus'))) eligible.push(v); else single.push(v);
  }
  return { eligible, single };
};

export const adoptTopics = async ({ limit } = {}) => {
  const { eligible, single } = await planAdoption();
  atomicWrite(PATHS.proposedCsv.replace('PROPOSED_ADDITIONS', 'SINGLE_SOURCE_TOPICS'),
    toCsv(single.map((v) => ({ title: v[0].title, source: v.map((x) => x.source_key).join('+'), url: v[0].url, groups: (v[0].topic_groups || []).join(' | ') })), ['title', 'source', 'url', 'groups']));
  const cats = new Map((await pool.query('SELECT id, slug FROM health_categories')).rows.map((r) => [r.slug, r.id]));
  const src = new Map((await pool.query('SELECT id, name FROM health_sources')).rows.map((r) => [r.name, r.id]));
  const NAME = { nhs: 'NHS (UK National Health Service)', medlineplus: 'MedlinePlus (U.S. National Library of Medicine)', who: 'World Health Organization (WHO)' };
  const adopted = []; const guessed = [];
  for (const v of (limit ? eligible.slice(0, limit) : eligible)) {
    const best = v.find((x) => x.source_key === 'nhs') || v[0];
    const name = best.title.replace(/\s+/g, ' ').trim();
    const slug = slugify(name);
    if ((await pool.query('SELECT 1 FROM health_conditions WHERE slug = $1', [slug])).rowCount) continue;
    const cat = pickCategory(name, v.flatMap((x) => x.topic_groups || []));
    const aliases = [...new Set(v.flatMap((x) => [x.title, ...(x.aliases || [])]).filter((a) => a && normName(a) !== normName(name)))].slice(0, 8);
    const created = await createCondition({
      name, short_description: `${name}: article being written and reviewed by the content pipeline.`, category_id: cats.get(cat.slug), content_origin: 'original',
      aliases, sections: [{ section_type: 'overview', content: 'This article is being prepared and has not been published.' }],
      references: v.map((x) => ({ source_id: src.get(NAME[x.source_key]) ?? null, reference_title: x.title, reference_url: x.url, licence_status: 'link_only', access_date: todayIso(),
        attribution_text: `Further reading: ${x.source_key}. MediRaksha's text is independently written; this is a link, not reproduced content.` })),
      change_summary: 'Placeholder created by the content pipeline from official source topics; not public',
    }, null);
    await pool.query(`UPDATE health_source_catalog SET status = 'drafted', condition_id = $1, last_drafted_at = NOW() WHERE id = ANY($2)`, [created.id, v.map((x) => x.id)]);
    adopted.push(slug); if (cat.guessed) guessed.push(`${slug} -> ${cat.slug}`);
  }
  return { adopted: adopted.length, slugs: adopted, category_guessed_review: guessed, single_source_topics: single.length };
};
