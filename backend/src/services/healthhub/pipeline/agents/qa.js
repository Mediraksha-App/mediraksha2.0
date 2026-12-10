import { SETTINGS, SECTION_KEYS, isAuthoritative } from '../config.js';
import { checkArticle, articleText, totalWords, emergencyOk } from '../articleRules.js';
import { readingEase, readingMinutes } from '../text.js';

// Agent 7: Final Quality Assurance Agent. Scores the article on ten dimensions and applies hard gates.
// A high score can never override a failed gate (medical review, compliance, safety, source verification).

const WEIGHTS = { medical_accuracy: 20, research_quality: 10, source_reliability: 10, completeness: 15, readability: 10, originality: 10, citation_quality: 10, safety: 5, seo: 5, formatting: 5 };
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
const CORE_FOR_SCORE = ['overview', 'understanding', 'symptoms', 'causes', 'risk_factors', 'diagnosis', 'treatment', 'prevention', 'complications', 'living_with', 'when_to_seek_care', 'faq'];

export const run = ({ research, article, review, compliance, seo, references, duplicates = [] }) => {
  const text = articleText(article); const words = totalWords(article);
  const minor = (review?.issues || []).filter((i) => i.severity === 'minor').length;
  const claims = research.stats?.claims || 0; const multi = research.stats?.multi_source || 0;
  const ease = readingEase(text);
  const present = CORE_FOR_SCORE.filter((k) => String(article.sections[k] || '').trim()).length;
  const paras = text.split(/\n\s*\n/); const longParas = paras.filter((p) => p.split(/\s+/).length > 180).length;
  const subheads = (text.match(/^### /gm) || []).length;
  const authRatio = references.length ? references.filter((r) => isAuthoritative(r.reference_url)).length / references.length : 0;
  const cited = SECTION_KEYS.filter((k) => article.sections[k]).every((k) => (article.section_sources?.[k] || []).length);
  const refsComplete = references.every((r) => r.reference_title && r.reference_url && r.access_date);

  const safetyProblems = checkArticle(article, { minWords: 0 });
  const scores = {
    medical_accuracy: review?.verdict === 'pass' ? clamp(100 - 3 * minor) : 0,
    research_quality: clamp(50 * Math.min(1, claims / 40) + 50 * Math.min(1, (claims ? multi / claims : 0) / 0.4)),
    source_reliability: clamp(authRatio * 100 - (research.sources.length < 3 ? 10 : 0)),
    completeness: clamp(60 * (present / CORE_FOR_SCORE.length) + 40 * Math.min(1, words / 1200)),
    readability: clamp(((ease - 20) / 35) * 100),
    originality: clamp(100 - (compliance?.max_overlap || 0) * 800),
    citation_quality: clamp((cited ? 40 : 0) + (refsComplete ? 30 : 0) + 30 * Math.min(1, (compliance?.sources_cited?.length || 0) / 3)),
    safety: safetyProblems.length || !emergencyOk(article) ? 0 : 100,
    seo: seo?.generated_by === 'model' ? 100 : 60,
    formatting: clamp(100 - 25 * longParas - (subheads < 3 ? 20 : 0) - (article.sections.faq ? 0 : 20) - (duplicates.length ? 20 : 0)),
  };
  const overall = Math.round(Object.entries(WEIGHTS).reduce((s, [k, w]) => s + scores[k] * w, 0) / 100);

  const gates = {
    medical_review_passed: review?.verdict === 'pass',
    compliance_passed: !!compliance?.pass,
    safety_passed: scores.safety === 100,
    sources_verified: research.sources.length >= SETTINGS.minSources && (compliance?.sources_cited?.length || 0) >= 2,
    no_duplicate: duplicates.length === 0,
  };
  const reasons = [];
  for (const [g, ok] of Object.entries(gates)) if (!ok) reasons.push(`gate failed: ${g}`);
  for (const [k, v] of Object.entries(scores)) if (v < SETTINGS.minDimension) reasons.push(`${k} scored ${v} (minimum ${SETTINGS.minDimension})`);
  if (overall < SETTINGS.qualityThreshold) reasons.push(`overall score ${overall} is below ${SETTINGS.qualityThreshold}`);
  if (duplicates.length) reasons.push(`very similar to existing article(s): ${duplicates.join(', ')}`);
  return { pass: reasons.length === 0, overall, scores, gates, reasons, words, reading_ease: ease, reading_minutes: readingMinutes(text), checked_at: new Date().toISOString() };
};

/** Turns QA findings into instructions the writer can act on in a rewrite. */
export const feedbackFor = (qa) => qa.reasons.map((r) => {
  if (/completeness/.test(r)) return 'Make the article more complete: cover every section the notes support and write fuller, still accurate explanations (aim for 1,200+ words).';
  if (/readability/.test(r)) return 'Use shorter sentences and plainer words; explain medical terms.';
  if (/formatting/.test(r)) return 'Use "### " subheadings inside long sections, keep paragraphs short, include the FAQ.';
  if (/originality/.test(r)) return 'Rewrite more independently: restructure sentences so nothing resembles a source page.';
  if (/citation/.test(r)) return 'Every section needs section_sources; cite at least 3 different pages where the notes allow.';
  return r;
});
