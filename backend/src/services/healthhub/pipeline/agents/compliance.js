import { isAuthoritative, hostOf, orgOf, SECTION_KEYS } from '../config.js';
import { todayIso } from '../text.js';
import { articleText, checkArticle } from '../articleRules.js';
import { overlapRatio, sharedRuns } from '../text.js';
import { reloadSourceText } from '../sources.js';

// Agent 6: Legal and Source Compliance Agent. Deterministic checks (no model), so results are reproducible.
// It reports risks for human review. It is NOT legal certification and says so in every report.

export const MAX_OVERLAP = 0.06;     // share of 6-word groups copied from any single source
const ENDORSE = /\b(endorsed|approved|certified|recommended|verified) by (the )?(who|nhs|cdc|nih|icmr|mohfw|ministry|government)\b/i;
const PERSONAL = /\b(you should (take|stop|start|increase|reduce)|take \d|your dose|we recommend that you (take|stop))\b/i;

// pg returns DATE columns as JS Dates (local midnight); String(date) would give "Wed Dec 09 ...", so format the local day.
const isoDay = (v) => {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null
    : `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  const s = String(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};

export const buildReferences =(research, article, existingRefs = []) => {
  const used = new Set(Object.values(article.section_sources || {}).flat());
  const fresh = research.sources.filter((s) => used.has(s.id)).map((s) => ({
    reference_title: s.title, reference_url: s.url, publication_date: /^\d{4}-\d{2}-\d{2}$/.test(s.published || '') ? s.published : null,
    access_date: s.accessed || todayIso(), licence_status: 'link_only', source_label: s.org,
    attribution_text: `${s.org}. Used as a source of facts; MediRaksha's text is independently written. This is a link, not reproduced content.`.slice(0, 500),
  }));
  const urls = new Set(fresh.map((r) => r.reference_url));
  // Keep references the article already had (including Indian programme pages), so nothing is lost.
  const kept = existingRefs.filter((r) => !urls.has(r.reference_url)).map((r) => ({
    reference_title: r.reference_title, reference_url: r.reference_url, source_id: r.source_id ?? null,
    publication_date: isoDay(r.publication_date),
    access_date: isoDay(r.access_date),
    attribution_text: r.attribution_text || null, licence_status: r.licence_status || 'link_only',
  }));
  return [...fresh, ...kept];
};

export const run = async (research, article, { references, texts: given }) => {
  const flags = []; const warnings = [];
  const text = articleText(article);
  flags.push(...checkArticle(article, { minWords: 600 }).filter((p) => !/words/.test(p)));
  if (ENDORSE.test(text)) flags.push('text appears to claim endorsement by an organisation');
  if (PERSONAL.test(text)) flags.push('text contains personalised treatment or dosing instructions');

  // Citations
  const used = new Set(Object.values(article.section_sources || {}).flat());
  for (const k of SECTION_KEYS) if (article.sections[k] && !(article.section_sources?.[k] || []).length) flags.push(`section "${k}" has no cited source`);
  if (used.size < 2) flags.push(`only ${used.size} distinct source(s) are cited (need at least 2 so key claims can be cross-checked)`);
  for (const r of references.filter((x) => research.sources.some((s) => s.url === x.reference_url))) {
    if (!r.reference_title || !r.reference_url || !r.access_date) flags.push(`reference incomplete: ${r.reference_url}`);
  }
  const nonAuth = references.filter((r) => !isAuthoritative(r.reference_url));
  if (nonAuth.length) warnings.push(`non-authoritative reference host(s): ${[...new Set(nonAuth.map((r) => hostOf(r.reference_url)))].join(', ')}`);

  // Similarity against each source actually read (the page text is re-read from the local cache, or fetched again)
  let texts = given;
  if (!texts?.length) texts = await reloadSourceText(research.sources);
  const similarity = [];
  if (texts.length < Math.min(2, research.sources.length)) flags.push('source pages could not be re-read, so copied-text similarity was not verified');
  for (const s of texts) {
    const ratio = overlapRatio(text, s.text, 6);
    const runs = sharedRuns(text, s.text, 6).sort((x, y) => y.length - x.length);
    const run8 = runs.find((r) => r.split(' ').length >= 8) || null;
    similarity.push({ source: s.id, org: s.org, overlap_6gram: Math.round(ratio * 1000) / 1000, verbatim_8word_run: run8, shared_runs_6plus: runs.length });
    if (run8) {
      // List every shared run of 6+ words at once, so one rewrite can remove them all instead of one per round.
      flags.push(`8+ consecutive words are identical to ${s.id}. Rephrase ALL of these passages that match ${s.id} (different sentence structure and wording): ${runs.slice(0, 30).map((r) => `"${r}"`).join(' | ')}`);
    } else if (ratio > MAX_OVERLAP) flags.push(`${Math.round(ratio * 100)}% of 6-word phrases match ${s.id} (limit ${MAX_OVERLAP * 100}%). Rephrase these passages: ${runs.slice(0, 30).map((r) => `"${r}"`).join(' | ')}`);
  }

  // Items that always need a human, whatever the automated result
  warnings.push('Images: none used in this article, so no image licences are involved.');
  warnings.push('Clinical accuracy still requires sign-off by a qualified clinician (this check is not legal or medical certification).');
  if (research.conflicts?.length) warnings.push(`${research.conflicts.length} source conflict(s) recorded; a reviewer should confirm how the article words them.`);
  const gaps = research.gaps || [];
  if (gaps.length) warnings.push(`evidence gaps noted by research: ${gaps.slice(0, 4).join('; ')}`);

  return {
    pass: flags.length === 0,
    flags: [...new Set(flags)], warnings,
    similarity, max_overlap: Math.max(0, ...similarity.map((x) => x.overlap_6gram)),
    references_checked: references.length, authoritative_references: references.length - nonAuth.length,
    sources_cited: [...used].sort(), orgs: [...new Set(research.sources.map((s) => orgOf(s.url)))],
    images: 'none', disclaimer_note: 'Automated similarity and compliance screening only. It is not a legal opinion or certification.',
    checked_at: new Date().toISOString(),
  };
};
