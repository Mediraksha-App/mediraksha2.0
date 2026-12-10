import { pool } from '../../../config/db.js';
import { PATHS, STATUS, STAGES, SETTINGS, DISCLAIMER } from './config.js';
import * as S from './state.js';
import { loadArtifact, atomicWrite } from './state.js';
import { checkArticle } from './articleRules.js';
import { toCsv } from './text.js';
import { modelName, provider } from './llm.js';

// Phase 9 / 13: human-readable reports, regenerated from the ledger and saved artifacts at any time.

const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.map((c) => String(c ?? '').replace(/\|/g, '/')).join(' | ')} |`).join('\n')}\n`;

/** Rule check of the articles already in the database (no AI used). Shows which existing articles break the new rules. */
export const assessExisting = async () => {
  const { rows } = await pool.query(
    `SELECT c.slug, c.name, c.short_description, json_object_agg(s.section_type, s.content) AS sections
       FROM health_conditions c JOIN health_condition_sections s ON s.condition_id = c.id GROUP BY c.id`);
  const out = [];
  for (const r of rows) {
    const problems = checkArticle({ short_description: r.short_description, sections: r.sections }, { minWords: 900 });
    out.push({ slug: r.slug, name: r.name, problems });
  }
  return out;
};

export const writeReports = async () => {
  const L = S.getLedger(); const recs = Object.values(L.articles);
  const by = count(recs, (r) => r.status);
  const inv = await pool.query(`SELECT COUNT(*)::int AS n FROM health_conditions`);
  const total = inv.rows[0].n;
  const done = recs.filter((r) => r.status === STATUS.AWAITING_CLINICAL_APPROVAL);
  const manual = recs.filter((r) => r.status === STATUS.MANUAL_REVIEW);
  const failed = recs.filter((r) => r.status === STATUS.FAILED);
  const inflight = recs.filter((r) => ![STATUS.AWAITING_CLINICAL_APPROVAL, STATUS.MANUAL_REVIEW, STATUS.FAILED, STATUS.NOT_STARTED, STATUS.PUBLISHED, STATUS.APPROVED].includes(r.status));
  const notStarted = total - recs.length + recs.filter((r) => r.status === STATUS.NOT_STARTED).length;
  const cats = count(done, (r) => r.category);

  atomicWrite(PATHS.progress, `# Health Hub content pipeline: progress

Generated ${new Date().toISOString()} (regenerate with \`npm run healthhub:pipeline -- report\`). Ledger: \`backend/content-pipeline/ARTICLE_GENERATION_STATUS.json\`.

## Summary
- Articles in the Health Hub inventory: **${total}**
- **Awaiting clinical approval** (every automated stage passed, saved as a pending revision, NOT public): **${done.length}**
- In progress / interrupted (will resume): ${inflight.length}
- Manual review queue (automation could not finish safely): ${manual.length}
- Failed (errors, can be retried): ${failed.length}
- Not started: ${notStarted}
- Published or approved by a human through the pipeline: ${recs.filter((r) => [STATUS.APPROVED, STATUS.PUBLISHED].includes(r.status)).length}

AI model used: ${provider() || 'none configured'} / ${modelName()}. Requests made: ${L.usage.calls}; tokens in/out: ${L.usage.input_tokens}/${L.usage.output_tokens}.

## Status counts
${table(['Status', 'Articles'], Object.entries(by).sort())}
## Awaiting clinical approval, by category
${table(['Category', 'Articles'], Object.entries(cats).sort())}
## Manual review queue
${manual.length ? table(['Article', 'Reason'], manual.map((r) => [r.slug, r.manual_review?.reason])) : 'None.\n'}
## Failed
${failed.length ? table(['Article', 'Last error'], failed.map((r) => [r.slug, r.last_error])) : 'None.\n'}
## How to continue
\`npm run healthhub:pipeline -- resume\` continues unfinished articles and starts the next ones. Completed stages are never repeated.
`);

  const q = done.map((r) => ({ r, qa: loadArtifact(r.slug, 'qa') })).filter((x) => x.qa);
  const existing = await assessExisting();
  const bad = existing.filter((e) => e.problems.length);
  atomicWrite(PATHS.qualityReport, `# Content quality report

Generated ${new Date().toISOString()}. Scores are automated (0-100). A high score never overrides a failed gate (medical review, compliance, safety, source verification), and **no score is clinical approval**.

Pass rule: all gates pass, every dimension >= ${SETTINGS.minDimension}, overall >= ${SETTINGS.qualityThreshold}.

## Pipeline articles (${q.length})
${q.length ? table(['Article', 'Overall', 'Medical', 'Research', 'Sources', 'Complete', 'Read', 'Original', 'Citations', 'Safety', 'SEO', 'Format', 'Words'],
    q.sort((a, b) => a.qa.overall - b.qa.overall).map(({ r, qa }) => [r.slug, qa.overall, ...['medical_accuracy', 'research_quality', 'source_reliability', 'completeness', 'readability', 'originality', 'citation_quality', 'safety', 'seo', 'formatting'].map((k) => qa.scores[k]), qa.words])) : 'No articles have completed the pipeline yet.\n'}
## Articles that did not pass
${[...manual, ...failed].length ? table(['Article', 'Status', 'Why'], [...manual, ...failed].map((r) => [r.slug, r.status, r.manual_review?.reason || r.last_error])) : 'None.\n'}
## Existing live articles checked against the new rules (no AI)
${existing.length} articles checked; ${bad.length} do not meet the new standard (most are shorter than ${900} words and lack the new sections). They stay live until a reviewed revision replaces them.
${bad.length ? table(['Article', 'Problems'], bad.map((e) => [e.slug, e.problems.slice(0, 3).join('; ')])) : ''}`);

  const comp = done.map((r) => ({ r, c: loadArtifact(r.slug, 'compliance') })).filter((x) => x.c);
  atomicWrite(PATHS.complianceReport, `# Content compliance report

Generated ${new Date().toISOString()}. This is **automated screening, not legal advice or certification.** Items marked "human review" need a person.

## Standard disclaimer used for educational content
> ${DISCLAIMER}

## Legal and content compliance checklist (human review required)
- [ ] A qualified clinician has reviewed each article's medical statements, especially treatment, diagnosis and emergency sections.
- [ ] Source terms of use (NHS, MedlinePlus, WHO, CDC and others) re-checked by someone responsible for legal review. Articles link to sources and do not reproduce them; the automated similarity check is a screen only.
- [ ] India: DPDP Act 2023 review for any feature that stores health-related user data (bookmarks, recently viewed). Articles themselves contain no personal data.
- [ ] India: confirm the educational disclaimer and the "no diagnosis or treatment" positioning are acceptable under applicable telemedicine and advertising rules (e.g. Drugs and Magic Remedies Act, Consumer Protection Act) with counsel.
- [ ] Images: the pipeline adds none. Before adding any image, record its source and licence.
- [ ] The AI provider's data terms (free tiers may use inputs to improve products) are acceptable for sending public source-page text.
- [ ] An accountable reviewer name and date are recorded in the admin tool before publication.

## Per-article results (${comp.length})
${comp.length ? table(['Article', 'Compliance', 'Sources cited', 'Max overlap', 'Warnings'], comp.map(({ r, c }) => [r.slug, c.pass ? 'pass' : 'FAIL', c.sources_cited.join(' '), `${Math.round(c.max_overlap * 1000) / 10}%`, c.warnings.length])) : 'No articles have been checked yet.\n'}
`);

  atomicWrite(PATHS.clinicalQueue, toCsv(done.map((r) => ({ slug: r.slug, name: r.name, category: r.category, condition_id: r.condition_id, overall_score: r.scores?.overall, words: loadArtifact(r.slug, 'qa')?.words, saved_as: loadArtifact(r.slug, 'saved')?.as, admin_path: `/healthhub/admin (open "${r.name}", pending revision)` })),
    ['slug', 'name', 'category', 'condition_id', 'overall_score', 'words', 'saved_as', 'admin_path']));
  return { total, awaiting: done.length, manual: manual.length, failed: failed.length, in_progress: inflight.length, not_started: notStarted };
};
export { STAGES };
