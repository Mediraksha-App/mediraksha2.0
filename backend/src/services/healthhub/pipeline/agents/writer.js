import * as llm from '../llm.js';
import { SECTION_KEYS, SETTINGS } from '../config.js';
import { checkArticle } from '../articleRules.js';

// Agent 2: Article Writing Agent. Turns approved research notes into the standard article.
// It never sees the source pages, only the notes, so wording is independent of the sources.

const SYSTEM = `You write patient-education articles for MediRaksha, a health information site for ordinary readers in India.
Rules:
- Build the article ONLY from the research notes supplied. Do not add facts from your own knowledge. If the notes do not cover a section, leave that section out (never pad it). Claims backed by one page only should be worded cautiously.
- Write original, clear prose in your own words. Explain medical terms the first time you use them. Use short paragraphs.
- Never give medicine doses, amounts or schedules, and never tell a reader to start, stop or change a medicine. Naming a medicine type is fine. No personal advice, no diagnosis, no guarantees. Do not say a condition is always preventable or curable.
- Where notes list conflicts or gaps, say plainly what is uncertain instead of choosing one version.
- Never quote hotline numbers or UK/US services; do not write "GP" (write "doctor"). For emergencies write "your local emergency number (112 in India)". Only mention India-specific facts when the notes contain them.
- Format: plain text only. Paragraphs are separated by a blank line. Bullet points are lines starting with "- ". Use "### " lines for short subheadings inside a section. No links, no HTML, no bold markers, no "#" or "##" headings.
- Sections (JSON keys) and what they hold:
  overview: what it is, why it matters, how it affects the body (2-3 paragraphs, easy to scan).
  understanding: how it develops, biological mechanism in plain words, different forms.
  symptoms: common, less common, early signs, advanced symptoms where relevant (bullets welcome).
  causes: established causes and contributing factors.
  risk_factors: who is more likely to develop it; separate "### Risk factors you can change" and "### Risk factors you cannot change" when the notes allow.
  types: recognised types or classifications (omit if none).
  diagnosis: how doctors identify it, common tests, what results generally indicate, limits of testing. Say that self-diagnosis is not reliable.
  treatment: established approaches, medical and lifestyle management, monitoring and follow-up. No doses.
  complications: possible complications and why they matter.
  prevention: evidence-based measures, screening if relevant. Do not imply every case is preventable.
  living_with: daily management, diet and lifestyle where the notes support it, follow-up, long-term outlook.
  when_to_seek_care: when to see a doctor, then a clear list of emergency warning signs that need urgent care ("your local emergency number (112 in India)").
  faq: 5 to 8 real questions, each as a "### Question?" line followed by a short answer paragraph, answers drawn only from the notes.
- Target roughly 1,200-2,000 words in total when the notes allow it. Depth and accuracy matter more than length; never invent content to reach a length.
Return ONLY JSON:
{"short_description":"40-300 characters","aliases":["other names from the notes"],
 "sections":{${SECTION_KEYS.map((k) => `"${k}":"..."`).join(',')}},
 "section_sources":{"overview":["S1","S2"]},
 "uncertainty_notes":["places where evidence was thin or conflicting"]}
"section_sources" lists, for every section you wrote, the page ids (from the notes) its facts come from.`;

const notesBlock = (research) => JSON.stringify({
  condition: research.name, category: research.category,
  pages: research.sources.map((s) => ({ id: s.id, org: s.org, published: s.published })),
  notes: research.notes, faq_candidates: research.faq_candidates, conflicts: research.conflicts, gaps: research.gaps,
});

export const validateWriter = (a, research) => {
  const problems = checkArticle(a, { minWords: 700 });
  const ids = new Set(research.sources.map((s) => s.id));
  if (!a?.section_sources || typeof a.section_sources !== 'object') problems.push('section_sources is missing');
  else {
    for (const k of Object.keys(a.sections || {})) {
      const src = a.section_sources[k];
      if (!Array.isArray(src) || !src.length) problems.push(`section "${k}" has no section_sources`);
      else if (src.some((x) => !ids.has(x))) problems.push(`section "${k}" cites an unknown source id`);
    }
  }
  return problems;
};

/** Writes (or, when `previous` is given, revises) the article. Retries internally on structural problems. */
export const run = async (research, { previous = null, feedback = [] } = {}) => {
  let fb = [...feedback]; let art = previous; let problems = [];
  for (let attempt = 1; attempt <= SETTINGS.maxStageAttempts; attempt++) {
    const revising = art && fb.length;
    art = await llm.json({
      label: revising ? 'writer-revise' : 'writer', system: SYSTEM, maxTokens: 16000,
      user: `<research_notes>\n${notesBlock(research)}\n</research_notes>`
        + (revising ? `\n\n<previous_article>\n${JSON.stringify(art)}\n</previous_article>\n\nReviewers rejected the previous article. Fix EVERY point below, keep what was correct, and return the complete JSON again:\n${fb.map((f) => `- ${f}`).join('\n')}` : '\n\nWrite the article.'),
    });
    problems = validateWriter(art, research);
    if (!problems.length) return { ok: true, article: art };
    fb = problems;
  }
  return { ok: false, reason: `writer output failed structural checks: ${problems.join('; ')}`.slice(0, 480), article: art };
};
