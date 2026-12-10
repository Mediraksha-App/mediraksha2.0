import * as llm from '../llm.js';
import { SETTINGS } from '../config.js';
import { gatherSources, describeSources } from '../sources.js';
import { DOSE } from '../../healthhubDraftService.js';

// Agent 1: Medical Research Agent.
// Reads the authoritative pages for one condition and extracts structured, source-tagged notes. The notes are
// the ONLY thing the writer later sees, so every claim in an article traces back to a page we actually read.

export const AREAS = ['overview', 'mechanism', 'types', 'causes', 'risk_factors', 'symptoms', 'urgent_signs', 'diagnosis',
  'treatment', 'prevention', 'complications', 'living_with', 'when_to_seek_care', 'india_context'];

const SYSTEM = `You are a medical research assistant. You read official health pages and extract facts as structured notes.
Rules:
- Use ONLY facts stated in the supplied pages. Never add facts from your own knowledge, never guess, never invent numbers.
- Write each claim as one short, plain-English sentence in your own words. Never copy a sentence from a page.
- Tag every claim with the ids of the pages that state it, e.g. ["S1","S3"]. A claim stated by two or more pages is stronger.
- Never record medicine doses, amounts or schedules. Naming a medicine type is fine.
- Do not record national hotline numbers or UK/US services; for emergencies the site says "your local emergency number (112 in India)".
- If pages disagree (for example on a number, a threshold or a recommendation), list it under "conflicts" with both page ids. If a topic is not covered by any page, list it under "gaps". Never fill a gap yourself.
- "published" is the page's own "last reviewed"/"updated" date if the page text shows one (YYYY-MM-DD or the text as shown), else null.
Return ONLY JSON:
{"condition_type":"short phrase","pages":[{"id":"S1","published":null,"evidence_level":"patient information | clinical guidance | public health agency"}],
 "notes":{${AREAS.map((a) => `"${a}":[{"claim":"...","src":["S1"]}]`).join(',')}},
 "faq_candidates":[{"question":"...","claim":"...","src":["S1"]}],
 "conflicts":[{"topic":"...","detail":"...","src":["S1","S2"]}],"gaps":["..."],"aliases":["other common names stated in the pages"]}
Areas: overview=what it is and why it matters; mechanism=how it develops or affects the body; types=recognised forms; urgent_signs=emergency warning signs; living_with=daily management and long-term outlook; india_context=only if a page explicitly mentions India or South Asia.`;

const buildUser = (name, sources) => `Condition: ${name}\n\n${sources.map((s) => `<page id="${s.id}" org="${s.org}" url="${s.url}">\n${s.text}\n</page>`).join('\n\n')}`;

/** Deterministic completeness check on the notes. Returns a list of problems (empty = research is complete). */
export const checkResearch = (res, sourceIds) => {
  const problems = [];
  const ids = new Set(sourceIds);
  const notes = res?.notes;
  if (!notes || typeof notes !== 'object') return ['notes are missing'];
  let total = 0; let bad = 0; let multi = 0;
  for (const a of AREAS) {
    for (const n of notes[a] || []) {
      total++;
      if (typeof n?.claim !== 'string' || n.claim.length < 8) { bad++; continue; }
      if (!Array.isArray(n.src) || !n.src.length || n.src.some((s) => !ids.has(s))) bad++;
      else if (new Set(n.src).size > 1) multi++;
      if (DOSE.test(n.claim)) problems.push(`a claim contains a dose or amount: "${n.claim.slice(0, 60)}"`);
    }
  }
  if (total < 12) problems.push(`only ${total} source-backed claims were extracted (need at least 12)`);
  if (bad > 0) problems.push(`${bad} claim(s) have no valid source id`);
  for (const a of ['overview', 'symptoms', 'treatment', 'when_to_seek_care']) if (!(notes[a] || []).length) problems.push(`no notes for "${a}"`);
  return Object.assign(problems, { stats: { claims: total, multi_source: multi } });
};

export const run = async (inv) => {
  const g = await gatherSources(inv.condition_id, inv.slug, inv.name);
  if (g.sources.length < SETTINGS.minSources) {
    return { ok: false, manual: true, reason: `only ${g.sources.length} readable authoritative source(s) (need ${SETTINGS.minSources}) even after searching for another official page; ${g.failed.length} failed to load`, failed: g.failed, sources: describeSources(g.sources), texts: g.sources };
  }
  let feedback = '';
  let res = null; let problems = [];
  for (let attempt = 1; attempt <= SETTINGS.maxStageAttempts; attempt++) {
    res = await llm.json({
      label: 'research', system: SYSTEM, maxTokens: 12000,
      user: buildUser(inv.name, g.sources) + (feedback ? `\n\nYour previous notes were rejected: ${feedback}. Fix this and return the JSON again.` : ''),
    });
    problems = checkResearch(res, g.sources.map((s) => s.id));
    if (!problems.length) break;
    feedback = problems.join('; ');
  }
  const stats = problems.stats;
  if (problems.length) return { ok: false, manual: true, reason: `research incomplete after ${SETTINGS.maxStageAttempts} attempts: ${feedback}`.slice(0, 480), sources: describeSources(g.sources), texts: g.sources };
  const pubs = new Map((res.pages || []).map((p) => [p.id, p]));
  const sources = describeSources(g.sources).map((s) => ({ ...s, published: pubs.get(s.id)?.published || s.publication_date || null, evidence_level: pubs.get(s.id)?.evidence_level || null }));
  return {
    ok: true, texts: g.sources,
    artifact: { slug: inv.slug, name: inv.name, category: inv.category, researched_at: new Date().toISOString(), sources, failed_sources: g.failed,
      notes: res.notes, faq_candidates: res.faq_candidates || [], conflicts: res.conflicts || [], gaps: res.gaps || [], aliases: res.aliases || [], stats },
  };
};
