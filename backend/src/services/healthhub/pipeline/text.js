// Small text helpers shared by the agents and the quality checks. No dependencies.

export const wordsOf = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter(Boolean);
export const wordCount = (s) => wordsOf(s).length;
export const sentences = (s) => String(s || '').replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length > 1);

const syllables = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length);
};
/** Flesch reading ease (higher = easier). Medical terms are long, so 45+ is acceptable for health text. */
export const readingEase = (text) => {
  const ws = wordsOf(text); const ss = sentences(text);
  if (ws.length < 30 || !ss.length) return 0;
  const syl = ws.reduce((n, w) => n + syllables(w), 0);
  return Math.round((206.835 - 1.015 * (ws.length / ss.length) - 84.6 * (syl / ws.length)) * 10) / 10;
};

/** Longest run of identical consecutive n-word groups shared with a source (verbatim copying signal). */
export const shingles = (text, n) => {
  const w = wordsOf(text); const set = new Set();
  for (let i = 0; i + n <= w.length; i++) set.add(w.slice(i, i + n).join(' '));
  return set;
};
/** Share (0-1) of the article's n-word groups that also occur in the source text. */
export const overlapRatio = (article, source, n = 6) => {
  const a = wordsOf(article); if (a.length < n) return 0;
  const s = shingles(source, n); let hit = 0; const total = a.length - n + 1;
  for (let i = 0; i < total; i++) if (s.has(a.slice(i, i + n).join(' '))) hit++;
  return hit / total;
};

export const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s || '');
export const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
export const todayIso = () => new Date().toISOString().slice(0, 10);
export const readingMinutes = (text) => Math.max(1, Math.round(wordCount(text) / 200));

/** Every maximal run of at least `min` consecutive words that also appears, in the same order, in the source. */
export const sharedRuns = (article, source, min = 6) => {
  const a = wordsOf(article); const sh = shingles(source, min); const runs = [];
  let start = -1;
  for (let i = 0; i + min <= a.length; i++) {
    const hit = sh.has(a.slice(i, i + min).join(' '));
    if (hit && start < 0) start = i;
    if (!hit && start >= 0) { runs.push(a.slice(start, i - 1 + min).join(' ')); start = -1; }
  }
  if (start >= 0) runs.push(a.slice(start).join(' '));
  return runs;
};
