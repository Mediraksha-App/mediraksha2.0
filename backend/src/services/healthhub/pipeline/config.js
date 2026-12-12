import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Central settings for the Health Hub content pipeline. Everything can be overridden with environment variables
// (HEALTHHUB_PIPELINE_*) so tests can point the pipeline at a temporary folder.

const here = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = path.resolve(here, '../../../..');
export const ROOT = process.env.HEALTHHUB_PIPELINE_DIR || path.join(BACKEND_ROOT, 'content-pipeline');
export const PATHS = {
  root: ROOT,
  ledger: path.join(ROOT, 'ARTICLE_GENERATION_STATUS.json'),
  artifacts: path.join(ROOT, 'artifacts'),
  cache: path.join(ROOT, '.cache'),
  lock: path.join(ROOT, '.pipeline.lock'),
  errors: path.join(ROOT, 'pipeline-errors.log'),
  inventoryCsv: path.join(ROOT, 'DISEASE_MASTER_INVENTORY.csv'),
  proposedCsv: path.join(ROOT, 'PROPOSED_ADDITIONS.csv'),
  qualityReport: path.join(ROOT, 'CONTENT_QUALITY_REPORT.md'),
  complianceReport: path.join(ROOT, 'CONTENT_COMPLIANCE_REPORT.md'),
  progress: path.join(ROOT, 'HEALTH_HUB_PROGRESS.md'),
  clinicalQueue: path.join(ROOT, 'CLINICAL_REVIEW_QUEUE.csv'),
  sourceCandidates: path.join(ROOT, 'source-candidates.json'),
  sourceLimits: path.join(ROOT, 'source-limits.json'), // {"slug": n}: articles allowed more than SETTINGS.maxSources
};

const int = (name, d) => Math.max(0, parseInt(process.env[name] || '', 10) || d);
export const SETTINGS = {
  maxStageAttempts: 3,          // automatic revision attempts per stage before manual review
  maxRewriteCycles: 3,          // full re-write cycles triggered by compliance / QA findings
  concurrency: () => int('HEALTHHUB_PIPELINE_CONCURRENCY', 3),
  requestsPerMinute: () => int('HEALTHHUB_PIPELINE_RPM', 8),
  maxSources: 4,                // sources fetched and used per article
  minSources: 2,                // fewer than this successfully read sources => manual review (not enough to cross-check)
  staleDays: () => int('HEALTHHUB_PIPELINE_STALE_DAYS', 365),
  qualityThreshold: 80,
  minDimension: 60,
};

// Statuses shown to people (names follow the product brief). 'manual_review' is a queue, not a pass.
export const STATUS = Object.freeze({
  NOT_STARTED: 'not_started',
  RESEARCHING: 'researching',
  DRAFT_GENERATED: 'draft_generated',
  MEDICAL_REVIEW_PENDING: 'medical_review_pending',
  REVISION_REQUIRED: 'revision_required',
  EDITORIAL_REVIEW_PENDING: 'editorial_review_pending',
  SEO_PENDING: 'seo_pending',
  COMPLIANCE_REVIEW_PENDING: 'compliance_review_pending',
  QA_PASSED: 'qa_passed',
  AWAITING_CLINICAL_APPROVAL: 'awaiting_clinical_approval',
  APPROVED: 'approved_for_publication',
  PUBLISHED: 'published',
  UPDATE_REQUIRED: 'update_required',
  MANUAL_REVIEW: 'manual_review',
  FAILED: 'failed',
});

// Ordered pipeline stages. Resuming always continues from the first stage that has not passed.
export const STAGES = ['research', 'draft', 'medical_review', 'editorial', 'seo', 'compliance', 'qa', 'save'];

export const SECTION_KEYS = ['overview', 'understanding', 'symptoms', 'causes', 'risk_factors', 'types', 'diagnosis',
  'treatment', 'complications', 'prevention', 'living_with', 'when_to_seek_care', 'faq'];
// A section may be left out when the sources do not cover it. These must always be present.
export const REQUIRED_SECTIONS = ['overview', 'symptoms', 'treatment', 'when_to_seek_care'];

export const DISCLAIMER = 'This article is for general education only. It is not medical advice, a diagnosis or a treatment plan, and it does not replace care from a qualified doctor. If you think you or someone else has a medical emergency, call your local emergency number (112 in India).';

// Authoritative hosts. A reference outside this list is allowed but counts against "source reliability".
export const AUTHORITATIVE_HOSTS = [
  'who.int', 'cdc.gov', 'nih.gov', 'nlm.nih.gov', 'medlineplus.gov', 'niddk.nih.gov', 'nhs.uk', 'icmr.gov.in',
  'mohfw.gov.in', 'nhp.gov.in', 'ncdc.mohfw.gov.in', 'ncvbdc.mohfw.gov.in', 'tbcindia.mohfw.gov.in', 'nhm.gov.in',
  'pmjay.gov.in', 'nha.gov.in', 'ncbi.nlm.nih.gov', 'cancer.gov', 'heart.org', 'diabetes.org',
  'aiims.edu', 'cochranelibrary.com', 'bmj.com', 'thelancet.com',
  'nice.org.uk', 'wmo.int',
  'pcds.org.uk', // Primary Care Dermatology Society: UK clinical professional body (like heart.org / diabetes.org); terms checked 2026-12-10
];
// Hosts that are NOT authoritative but were checked page by page (licence, terms, robots.txt) and may be used only when a
// page is listed explicitly in source-candidates.json. They are never auto-discovered and still count against
// "source reliability", and compliance still warns about them.
export const REVIEWED_EXTRA_HOSTS = [
  'en.wikipedia.org', // CC BY-SA 4.0: commercial reuse allowed with attribution; facts only, original wording
];
export const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
export const isAuthoritative = (u) => { const h = hostOf(u); return AUTHORITATIVE_HOSTS.some((d) => h === d || h.endsWith(`.${d}`)); };
export const isReviewedExtra = (u) => { const h = hostOf(u); return REVIEWED_EXTRA_HOSTS.some((d) => h === d || h.endsWith(`.${d}`)); };
export const orgOf = (u) => {
  const h = hostOf(u);
  const map = [['nhs.uk', 'NHS (UK National Health Service)'], ['medlineplus.gov', 'MedlinePlus (U.S. National Library of Medicine)'],
    ['who.int', 'World Health Organization (WHO)'], ['cdc.gov', 'Centers for Disease Control and Prevention (CDC)'],
    ['nice.org.uk', 'National Institute for Health and Care Excellence (NICE)'], ['wmo.int', 'World Meteorological Organization (WMO)'],
    ['niddk.nih.gov', 'NIDDK (National Institutes of Health)'], ['nih.gov', 'National Institutes of Health (NIH)'],
    ['icmr.gov.in', 'Indian Council of Medical Research (ICMR)'], ['mohfw.gov.in', 'Ministry of Health and Family Welfare, India (MoHFW)'],
    ['nhp.gov.in', 'National Health Portal, India'], ['en.wikipedia.org', 'Wikipedia'],
    ['pcds.org.uk', 'Primary Care Dermatology Society (PCDS)']];
  return (map.find(([d]) => h === d || h.endsWith(`.${d}`)) || [null, h])[1];
};
