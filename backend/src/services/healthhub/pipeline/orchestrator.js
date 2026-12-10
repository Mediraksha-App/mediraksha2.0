import { STATUS, STAGES, SETTINGS } from './config.js';
import * as S from './state.js';
import * as llm from './llm.js';
import { QuotaExhausted, SessionPending } from './llm.js';
import { reloadSourceText } from './sources.js';
import * as research from './agents/research.js';
import * as writer from './agents/writer.js';
import * as medical from './agents/medicalReview.js';
import * as editorial from './agents/editorial.js';
import * as seoAgent from './agents/seo.js';
import * as compliance from './agents/compliance.js';
import * as qaAgent from './agents/qa.js';
import { articleText } from './articleRules.js';
import { getAdminCondition } from '../healthhubAdminService.js';
import { findNearDuplicates, relatedCandidates, saveForReview } from './save.js';

// The Manager / Orchestrator Agent.
// Runs articles in parallel (bounded concurrency) and the stages of one article in order:
//   research -> draft -> medical review (revision loop) -> editorial -> SEO -> compliance -> QA -> save for human review
// Every stage result is checkpointed before the next stage starts, so a stopped run resumes where it left off.
// An article is only "awaiting clinical approval" once every stage has really passed. Nothing is ever published here.

const DONE = new Set([STATUS.AWAITING_CLINICAL_APPROVAL, STATUS.APPROVED, STATUS.PUBLISHED]);
const log = (...a) => { if (!process.env.HEALTHHUB_PIPELINE_QUIET) console.log(new Date().toISOString().slice(11, 19), ...a); };

class Stop extends Error {} // clean stop for one article (manual review, failure) - never an uncaught crash

const toManual = (rec, reason) => { S.toManualReview(rec, reason); throw new Stop(reason); };

/** Runs (or resumes) one article. Returns the final record. Throws QuotaExhausted to halt the whole run. */
export const processArticle = async (inv) => {
  const rec = S.ensureRecord(inv); delete rec.waiting;
  if (DONE.has(rec.status) || rec.status === STATUS.MANUAL_REVIEW || rec.status === STATUS.FAILED) return rec;
  const st = (s) => rec.stages[s].status === 'passed';
  let res = S.loadArtifact(inv.slug, 'research'); let texts = null;
  let article = S.loadArtifact(inv.slug, 'article');
  let review = S.loadArtifact(inv.slug, 'review-medical');
  let seo = S.loadArtifact(inv.slug, 'seo');
  let comp = null; let references = S.loadArtifact(inv.slug, 'references');
  let guard = 0;
  try {
    while (!STAGES.every(st) && guard++ < 40) {
      const stage = STAGES.find((s) => !st(s));
      S.stageAttempt(rec, stage);
      if (rec.stages[stage].attempts > 8) toManual(rec, `stage "${stage}" kept failing (${rec.stages[stage].last_note || 'no detail'})`);

      if (stage === 'research') {
        S.setStatus(rec, STATUS.RESEARCHING);
        const r = await research.run(inv);
        texts = r.texts;
        if (!r.ok) { S.saveArtifact(inv.slug, 'research-failed', { reason: r.reason, failed: r.failed, sources: r.sources }); toManual(rec, r.reason); }
        res = r.artifact; S.saveArtifact(inv.slug, 'research', res);
        S.stageDone(rec, 'research', { sources: res.sources.length, claims: res.stats.claims });
      } else if (stage === 'draft') {
        const w = await writer.run(res);
        if (!w.ok) { S.stageFail(rec, 'draft', w.reason); if (rec.stages.draft.attempts >= SETTINGS.maxStageAttempts) toManual(rec, w.reason); continue; }
        article = w.article; S.saveArtifact(inv.slug, 'article', article); S.saveArtifact(inv.slug, 'article-first-draft', article);
        S.setStatus(rec, STATUS.DRAFT_GENERATED); S.stageDone(rec, 'draft');
      } else if (stage === 'medical_review') {
        S.setStatus(rec, STATUS.MEDICAL_REVIEW_PENDING);
        const m = await medical.run(res, article);
        review = m.report; S.saveArtifact(inv.slug, 'review-medical', { ...review, attempt: rec.stages.medical_review.attempts });
        if (m.pass) { S.stageDone(rec, 'medical_review', { attempts_used: rec.stages.medical_review.attempts }); continue; }
        if (rec.stages.medical_review.attempts >= SETTINGS.maxStageAttempts) toManual(rec, `medical review still failing after ${SETTINGS.maxStageAttempts} attempts: ${m.feedback[0] || ''}`);
        S.setStatus(rec, STATUS.REVISION_REQUIRED, m.feedback[0]);
        const w = await writer.run(res, { previous: article, feedback: m.feedback });
        if (w.article && w.ok) { article = w.article; S.saveArtifact(inv.slug, 'article', article); }
        S.stageFail(rec, 'medical_review', m.feedback[0]);
      } else if (stage === 'editorial') {
        S.setStatus(rec, STATUS.EDITORIAL_REVIEW_PENDING);
        const minor = [...(review?.issues || []).filter((i) => i.severity === 'minor').map((i) => `${i.section || ''}: ${i.problem}`), ...(review?.carry_to_editorial || [])];
        const e = await editorial.run(article, minor);
        article = e.article; S.saveArtifact(inv.slug, 'article', article); S.saveArtifact(inv.slug, 'editorial-report', e.report);
        S.stageDone(rec, 'editorial');
      } else if (stage === 'seo') {
        S.setStatus(rec, STATUS.SEO_PENDING);
        const o = await seoAgent.run(inv, article, await relatedCandidates(inv));
        seo = o.seo; S.saveArtifact(inv.slug, 'seo', seo); S.stageDone(rec, 'seo', { generated_by: seo.generated_by });
      } else if (stage === 'compliance') {
        S.setStatus(rec, STATUS.COMPLIANCE_REVIEW_PENDING);
        texts ||= await reloadSourceText(res.sources);
        const cur = await getAdminCondition(inv.condition_id);
        references = compliance.buildReferences(res, article, cur?.references || []);
        S.saveArtifact(inv.slug, 'references', references);
        comp = await compliance.run(res, article, { references, texts });
        S.saveArtifact(inv.slug, 'compliance', comp);
        if (comp.pass) { S.stageDone(rec, 'compliance'); continue; }
        await rewrite(rec, inv, res, article, comp.flags, (a) => { article = a; });
      } else if (stage === 'qa') {
        comp ||= S.loadArtifact(inv.slug, 'compliance');
        const dups = await findNearDuplicates(inv, articleText(article));
        const qa = qaAgent.run({ research: res, article, review, compliance: comp, seo, references, duplicates: dups });
        S.saveArtifact(inv.slug, 'qa', qa); rec.scores = { overall: qa.overall, ...qa.scores };
        if (qa.pass) { S.setStatus(rec, STATUS.QA_PASSED); S.stageDone(rec, 'qa', { overall: qa.overall }); continue; }
        const unfixable = !qa.gates.sources_verified || !qa.gates.no_duplicate;
        if (unfixable) toManual(rec, `QA: ${qa.reasons.join('; ')}`);
        await rewrite(rec, inv, res, article, qaAgent.feedbackFor(qa), (a) => { article = a; });
      } else if (stage === 'save') {
        const qa = S.loadArtifact(inv.slug, 'qa');
        const claimMap = { section_sources: article.section_sources, sources: res.sources.map(({ id, org, url, published, accessed }) => ({ id, org, url, published, accessed })), conflicts: res.conflicts, gaps: res.gaps, uncertainty_notes: article.uncertainty_notes || [] };
        const out = await saveForReview(inv, { article, references, seo, qa, claimMap });
        if (out.manual) toManual(rec, out.manual);
        S.saveArtifact(inv.slug, 'saved', { ...out, at: new Date().toISOString() });
        S.stageDone(rec, 'save', out);
        S.setStatus(rec, STATUS.AWAITING_CLINICAL_APPROVAL, out.saved ? `saved as ${out.as}` : out.reason);
      }
    }
    if (!STAGES.every(st)) toManual(rec, 'pipeline loop limit reached without completing all stages');
  } catch (err) {
    if (err instanceof Stop) { log('manual review:', inv.slug, '-', rec.manual_review?.reason); return rec; }
    if (err instanceof QuotaExhausted) throw err;
    if (err instanceof SessionPending) { // waiting for the session's answer: not a failure, and not an attempt
      const stage = STAGES.find((s) => !st(s)); if (stage) { rec.stages[stage].attempts = Math.max(0, rec.stages[stage].attempts - 1); rec.stages[stage].status = 'pending'; rec.stages[stage].waiting_for = err.id; S.touch(); }
      rec.waiting = err.label; return rec;
    }
    S.logError(inv.slug, 'pipeline', err);
    rec.last_error = String(err.message || err).slice(0, 300);
    const stage = STAGES.find((s) => !st(s));
    if (stage) S.stageFail(rec, stage, rec.last_error);
    rec.error_count = (rec.error_count || 0) + 1;
    if (rec.error_count >= 3) S.setStatus(rec, STATUS.FAILED, rec.last_error); else S.touch();
    log('error:', inv.slug, rec.last_error);
  }
  return rec;
};

// A compliance or QA failure sends the article back through writer -> medical review -> editorial -> SEO -> compliance.
const rewrite = async (rec, inv, res, article, feedback, setArticle) => {
  if (rec.rewrite_cycles >= SETTINGS.maxRewriteCycles) toManual(rec, `still failing after ${SETTINGS.maxRewriteCycles} rewrite cycles: ${feedback.slice(0, 3).join('; ')}`);
  S.setStatus(rec, STATUS.REVISION_REQUIRED, feedback[0]);
  // The cycle is counted only once the rewrite has really been applied. If the model answer is still pending,
  // writer.run throws and the next run repeats this step without using up a cycle.
  const w = await writer.run(res, { previous: article, feedback });
  if (!w.article) toManual(rec, w.reason || 'rewrite produced nothing');
  rec.rewrite_cycles += 1;
  setArticle(w.article); S.saveArtifact(inv.slug, 'article', w.article);
  S.resetStagesFrom(rec, 'medical_review');
};

/** Runs many articles with bounded concurrency. Stops cleanly (state saved) when the AI quota is exhausted. */
export const runBatch = async (targets, { concurrency = SETTINGS.concurrency() } = {}) => {
  const queue = [...targets]; const results = []; let halted = null;
  const worker = async () => {
    while (queue.length && !halted) {
      const inv = queue.shift();
      try {
        const rec = await processArticle(inv);
        results.push({ slug: inv.slug, status: rec.status, ...(rec.waiting ? { waiting: rec.waiting } : {}) });
        log(`${inv.slug}: ${rec.status}${rec.scores ? ` (${rec.scores.overall}/100)` : ''}`);
      } catch (e) {
        if (e instanceof QuotaExhausted) { halted = e.message; log('STOP:', e.message); } else throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return { results, halted, remaining: queue.length };
};

export const isDone = (rec) => !!rec && DONE.has(rec.status);
export { llm };
