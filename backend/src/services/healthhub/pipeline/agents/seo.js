import * as llm from '../llm.js';
import { SETTINGS } from '../config.js';
import { ABSOLUTE } from '../articleRules.js';

// Agent 5: SEO Agent. Search title, description, keywords and related-article suggestions.
// The article's slug is NEVER changed (existing links and bookmarks keep working). Related slugs must exist.

const SYSTEM = `You write search metadata for a health information article. Be accurate and plain; never promise cures or results; no clickbait; no keyword stuffing.
Return ONLY JSON: {"seo_title":"30-60 characters, includes the condition name","meta_description":"90-160 characters, a faithful summary","keywords":["3 to 8 distinct search phrases people would use, including common alternative names if the article states them"],"related_slugs":["3 to 6 slugs chosen ONLY from the candidate list: conditions a reader of this article would plausibly read next"]}`;

export const validateSeo = (o, selfSlug, validSlugs) => {
  const p = [];
  if (typeof o?.seo_title !== 'string' || o.seo_title.length < 25 || o.seo_title.length > 65) p.push('seo_title must be 25-65 characters');
  if (typeof o?.meta_description !== 'string' || o.meta_description.length < 80 || o.meta_description.length > 165) p.push('meta_description must be 80-165 characters');
  if (!Array.isArray(o?.keywords) || o.keywords.length < 3 || o.keywords.length > 10) p.push('keywords must be 3-10 items');
  else if (new Set(o.keywords.map((k) => String(k).toLowerCase())).size !== o.keywords.length) p.push('keywords repeat');
  if (ABSOLUTE.test(`${o?.seo_title} ${o?.meta_description}`)) p.push('title or description makes an absolute claim');
  const rel = Array.isArray(o?.related_slugs) ? o.related_slugs : [];
  if (rel.length < 1 || rel.some((s) => !validSlugs.has(s) || s === selfSlug)) p.push('related_slugs must be existing slugs from the candidate list (not this article)');
  return p;
};

const fallback = (name, desc, candidates) => ({
  seo_title: `${name}: symptoms, causes and treatment`.slice(0, 60),
  meta_description: desc.length >= 80 ? desc.slice(0, 160) : `${desc} Learn about symptoms, causes, diagnosis, treatment and when to see a doctor.`.slice(0, 160),
  keywords: [name.toLowerCase(), `${name.toLowerCase()} symptoms`, `${name.toLowerCase()} treatment`],
  related_slugs: candidates.slice(0, 3).map((c) => c.slug),
});

export const run = async (inv, article, candidates) => {
  const valid = new Set(candidates.map((c) => c.slug));
  let feedback = '';
  for (let attempt = 1; attempt <= SETTINGS.maxStageAttempts; attempt++) {
    const out = await llm.json({
      label: 'seo', system: SYSTEM, maxTokens: 2000,
      user: `Condition: ${inv.name}\nDescription: ${article.short_description}\nAlso known as: ${(article.aliases || []).join(', ') || 'none'}\nOverview: ${String(article.sections.overview || '').slice(0, 800)}\n\nCandidate related articles (slug: name):\n${candidates.map((c) => `${c.slug}: ${c.name}`).join('\n')}${feedback ? `\n\nYour previous answer was rejected: ${feedback}` : ''}`,
    });
    const problems = validateSeo(out, inv.slug, valid);
    if (!problems.length) return { ok: true, seo: { ...out, related_slugs: [...new Set(out.related_slugs)].slice(0, 6), generated_by: 'model' } };
    feedback = problems.join('; ');
  }
  return { ok: true, seo: { ...fallback(inv.name, article.short_description, candidates), generated_by: 'fallback', note: `model output rejected: ${feedback}`.slice(0, 200) } };
};
