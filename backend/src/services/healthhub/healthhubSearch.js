import { SYNONYMS } from '../../data/healthhubSynonyms.js';

// Pure search helpers (no database access) so they can be tested directly.

export const normalise = (s) =>
  String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Optimal string alignment distance: counts a swap of two neighbouring letters as one typo. */
export const editDistance = (a, b, max = 3) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
};

/** Spelling slack grows with word length; very short words must match exactly. */
const allowedTypos = (len) => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

/** Extra search terms for a query: curated synonyms for the whole phrase. */
export const expandQuery = (query) => {
  const key = normalise(query);
  return SYNONYMS[key] ? [...SYNONYMS[key]] : [];
};

/**
 * Typo-tolerant match of a query against an index of { id, labels: [name, ...aliases] }.
 * Every query word must be close to some word of a label. Returns best matches first.
 */
export const fuzzyMatch = (query, index, limit = 8) => {
  const words = normalise(query).split(' ').filter(Boolean);
  if (!words.length || words.join('').length < 3) return [];
  const out = [];
  for (const item of index) {
    let best = null;
    for (const label of item.labels) {
      const labelWords = normalise(label).split(' ').filter(Boolean);
      let total = 0; let ok = true;
      for (const w of words) {
        let wBest = Infinity;
        for (const lw of labelWords) {
          const d = editDistance(w, lw, allowedTypos(Math.max(w.length, lw.length)));
          // A query word may also be the start of a longer label word ("diabet" -> "diabetes").
          const p = w.length >= 4 && lw.startsWith(w) ? 0 : d;
          if (p < wBest) wBest = p;
        }
        if (wBest > allowedTypos(w.length)) { ok = false; break; }
        total += wBest;
      }
      if (ok && (best === null || total < best.score)) best = { score: total, label };
    }
    if (best) out.push({ id: item.id, score: best.score, label: best.label });
  }
  return out.sort((a, b) => a.score - b.score).slice(0, limit);
};
