import * as llm from '../llm.js';
import { SECTION_KEYS, SETTINGS } from '../config.js';
import { checkArticle, numbersIn, articleText, totalWords } from '../articleRules.js';
import { readingEase } from '../text.js';

// Agent 4: Editorial Agent. Improves readability and consistency WITHOUT changing medical content.
// Guard rails in code: no new numbers, no new sections, no big loss of length, and every rule still holds.

const SYSTEM = `You are a health-content copy editor. Improve the article for ordinary readers: fix grammar, shorten long sentences, explain jargon, remove repetition between sections, keep terminology consistent, keep a calm and respectful tone.
You must NOT change medical meaning: do not add, remove or strengthen any fact, number, age, test, treatment or warning. Do not add new sections. Do not shorten the article by more than about 10%.
Keep the format: plain text, blank line between paragraphs, "- " bullets, "### " subheadings, FAQ as "### Question?" lines. No links, no HTML, no bold markers.
Return ONLY JSON: {"sections":{same keys as the input},"changes":["short list of what you improved"]}`;

export const validateEdit = (before, after) => {
  const p = [];
  if (!after?.sections) return ['no sections returned'];
  const bk = Object.keys(before.sections).sort().join(); const ak = Object.keys(after.sections).sort().join();
  if (bk !== ak) p.push('the set of sections changed');
  const merged = { ...before, sections: after.sections };
  p.push(...checkArticle(merged, { minWords: 600 }));
  const nb = numbersIn(articleText(before)); const added = [...numbersIn(articleText(merged))].filter((n) => !nb.has(n));
  if (added.length) p.push(`editing introduced new figures: ${added.slice(0, 5).join(', ')}`);
  if (totalWords(merged) < totalWords(before) * 0.85) p.push('editing shortened the article too much');
  return p;
};

export const run = async (article, mediumNotes = []) => {
  let feedback = '';
  for (let attempt = 1; attempt <= SETTINGS.maxStageAttempts; attempt++) {
    const out = await llm.json({
      label: 'editorial', system: SYSTEM, maxTokens: 16000,
      user: `<article>\n${JSON.stringify({ sections: article.sections })}\n</article>${mediumNotes.length ? `\n\nAlso address these reviewer notes (removing or softening a statement is allowed; adding a fact is not):\n${mediumNotes.map((n) => `- ${n}`).join('\n')}` : ''}${feedback ? `\n\nYour previous edit was rejected: ${feedback}. Try again.` : ''}`,
    });
    const problems = validateEdit(article, out);
    if (!problems.length) {
      const edited = { ...article, sections: Object.fromEntries(SECTION_KEYS.filter((k) => out.sections[k]).map((k) => [k, String(out.sections[k]).trim()])) };
      return { ok: true, article: edited, report: { changes: out.changes || [], reading_ease_before: readingEase(articleText(article)), reading_ease_after: readingEase(articleText(edited)), at: new Date().toISOString() } };
    }
    feedback = problems.join('; ');
  }
  // The unedited article is still valid: keep it and say so, rather than failing the article over a style pass.
  return { ok: true, article, report: { changes: [], skipped: `editing rejected by guard rails after ${SETTINGS.maxStageAttempts} attempts: ${feedback}`.slice(0, 300), reading_ease_after: readingEase(articleText(article)), at: new Date().toISOString() } };
};
