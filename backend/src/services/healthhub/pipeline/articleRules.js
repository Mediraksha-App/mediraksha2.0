import { SECTION_KEYS, REQUIRED_SECTIONS } from './config.js';
import { DOSE, HOTLINE } from '../healthhubDraftService.js';
import { wordCount } from './text.js';

// Structural and safety rules every article must satisfy. Used by the writer (to reject its own output), the editorial
// agent (to make sure editing changed no facts), the compliance agent and the final QA agent.

export const ABSOLUTE = /\b(guaranteed?|100\s?%\s?(cure|effective|safe)|completely cured?|miracle|always cures?|never fails?|permanent cure|no side effects)\b/i;
export const SELF_DIAGNOSIS = /\b(you (definitely|certainly) have|if you have these symptoms you have|diagnose yourself|treat yourself at home with)\b/i;
export const LINKS = /https?:\/\/|www\.|<[a-z/][^>]*>|^#{1,2}\s|\*\*/m;

export const articleText = (a) => SECTION_KEYS.map((k) => a.sections?.[k]).filter(Boolean).join('\n\n');
export const totalWords = (a) => wordCount(articleText(a));
export const emergencyOk = (a) => /112/.test(a.sections?.when_to_seek_care || '') || /emergency/i.test(a.sections?.when_to_seek_care || '');

/** Returns a list of problem strings (empty = structurally and safety-wise acceptable). */
export const checkArticle = (a, { minWords = 700 } = {}) => {
  const p = [];
  if (!a || typeof a !== 'object') return ['article is not an object'];
  if (typeof a.short_description !== 'string' || a.short_description.length < 40 || a.short_description.length > 300) p.push('short_description must be 40-300 characters');
  const s = a.sections;
  if (!s || typeof s !== 'object') return [...p, 'sections are missing'];
  for (const k of Object.keys(s)) if (!SECTION_KEYS.includes(k)) p.push(`unknown section "${k}"`);
  for (const k of REQUIRED_SECTIONS) if (!String(s[k] || '').trim()) p.push(`required section "${k}" is empty`);
  const text = articleText(a);
  if (DOSE.test(text)) p.push('contains a medicine dose or amount');
  if (HOTLINE.test(text)) p.push('contains a hotline number or UK/US-specific service (use "your local emergency number (112 in India)")');
  if (LINKS.test(text)) p.push('contains a link, HTML, bold markers or a top-level markdown heading (only "### " subheadings are allowed)');
  if (ABSOLUTE.test(text)) p.push('contains an absolute or guaranteed-outcome claim');
  if (SELF_DIAGNOSIS.test(text)) p.push('encourages self-diagnosis or self-treatment');
  if (s.when_to_seek_care && !emergencyOk(a)) p.push('when_to_seek_care does not mention emergency care');
  if (s.faq) {
    const qs = (s.faq.match(/^### .+\?$/gm) || []).length;
    if (qs < 4) p.push(`faq needs at least 4 questions written as "### Question?" lines (found ${qs})`);
  }
  const w = wordCount(text);
  if (w < minWords) p.push(`article is only ${w} words (minimum ${minWords})`);
  return p;
};

/** Numbers (digits) used in the text, for "did editing add any new figures?" checks. */
// The house emergency number (112 in India) is wording, not a medical figure, so it never counts as a new number.
export const numbersIn = (t) => new Set((String(t).match(/\d+(?:[.,]\d+)?/g) || []).filter((n) => n !== '112'));
