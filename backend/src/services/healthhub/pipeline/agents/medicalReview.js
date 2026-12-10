import * as llm from '../llm.js';
import { checkArticle, articleText } from '../articleRules.js';

// Agent 3: Medical Review Agent. An AI SCREENING review against the research notes. It is not clinical approval.
// Two layers: deterministic safety rules (no model involved) and a model review of every claim against the notes.

const SYSTEM = `You are a cautious medical editor screening a patient-education article against research notes taken from official pages.
Check:
1. Every factual claim in the article is supported by the notes. Anything stated that the notes do not support is "unsupported".
2. Claims that contradict the notes, overstate certainty, or turn a single-source statement into a general rule.
3. Treatment: no medicine doses, no instruction to start/stop/change a medicine, no promises of cure, no unproven remedies.
4. Diagnosis: no encouragement of self-diagnosis; test results are described only in general terms the notes support.
5. Safety: emergency warning signs are present and clear; the article does not reassure where the notes warn.
6. Conflicts and gaps in the notes are reflected honestly (uncertainty is stated, not hidden).
7. Terminology and numbers match the notes (ages, thresholds, durations). Any number not in the notes is a problem.
House style is NOT a claim and must never be flagged: the phrase "your local emergency number (112 in India)", a general instruction to see a doctor, "self-diagnosis is not reliable" safety wording, and plain-language glosses of a term the notes already name. Flag a gloss only if it states a medical fact that could be wrong.
Severity: "critical" = could cause harm or states something false; "major" = unsupported or misleading claim; "minor" = wording.
Return ONLY JSON: {"verdict":"pass"|"revise","issues":[{"severity":"critical|major|minor","section":"key","problem":"quote or describe","fix":"what to change"}],"unsupported_claims":["..."],"safety_gaps":["..."],"outdated_risk":["..."],"summary":"one sentence"}
Use "pass" only if there are no critical or major issues.`;

export const run = async (research, article) => {
  const rules = checkArticle(article, { minWords: 700 });
  const out = await llm.json({
    label: 'medical-review', system: SYSTEM, maxTokens: 6000,
    user: `<research_notes>\n${JSON.stringify({ pages: research.sources.map((s) => ({ id: s.id, org: s.org, published: s.published })), notes: research.notes, conflicts: research.conflicts, gaps: research.gaps })}\n</research_notes>\n\n<article>\n${articleText(article)}\n</article>`,
  });
  const issues = Array.isArray(out.issues) ? out.issues.filter((i) => i && i.problem) : [];
  const blocking = issues.filter((i) => ['critical', 'major'].includes(i.severity));
  const unsupported = Array.isArray(out.unsupported_claims) ? out.unsupported_claims : [];
  const gaps = Array.isArray(out.safety_gaps) ? out.safety_gaps : [];
  // Blocking = the reviewer's own verdict, any critical/major issue, or a code-level safety rule. Minor unsupported wording and
  // small safety notes from a reviewer who passed the article are handed to the editorial agent to remove or soften instead.
  const pass = out.verdict === 'pass' && !blocking.length && !rules.length;
  const feedback = [
    ...rules.map((r) => `Safety/structure rule: ${r}`),
    ...blocking.map((i) => `[${i.severity}] ${i.section || ''}: ${i.problem}. Fix: ${i.fix || 'correct or remove'}`),
    ...(pass ? [] : unsupported.map((c) => `Unsupported claim (remove or rewrite to match the notes): ${c}`)),
    ...(pass ? [] : gaps.map((g) => `Safety gap: ${g}`)),
  ];
  const carry = pass ? [...unsupported.map((c) => `Remove or soften (not in the notes): ${c}`), ...gaps.map((g) => `Safety wording to check: ${g}`)] : [];
  return { pass, feedback, report: { verdict: pass ? 'pass' : 'revise', issues, unsupported_claims: unsupported, safety_gaps: gaps, outdated_risk: out.outdated_risk || [], rule_violations: rules, carry_to_editorial: carry, summary: out.summary || '', reviewed_at: new Date().toISOString(), note: 'AI screening review only; not clinical approval.' } };
};
