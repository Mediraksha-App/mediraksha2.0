import {
  listCategories, getCategoryBySlug, listConditions, suggest, listLetters, listFeatured, listPopular,
  getConditionBySlug, listRelated, recordPublicView,
} from '../services/healthhub/healthhubService.js';
import {
  resolvePublicConditionId, addBookmark, removeBookmark, listBookmarks, isBookmarked, listBookmarkedIds,
  recordRecentlyViewed, listRecentlyViewed, removeRecentlyViewed, clearRecentlyViewed,
} from '../services/healthhub/healthhubUserService.js';
import { resolveRole, ROLE_RANK } from '../middlewares/roleAuth.js';
import {
  HealthHubError, validateConditionPayload, listAdminConditions, getAdminCondition, createCondition,
  updateCondition, transitionCondition, upsertCategory, listSources, updateSource,
  listVersions, getVersion, discardRevision, getReviewQueue, createSource, rollbackToVersion, acceptReview, acceptAllReviews,
  listPipelineDraftPreviews, getPipelineDraftPreview,
} from '../services/healthhub/healthhubAdminService.js';
import {
  runMonitor, getMonitorStatus, listTasks, createManualTask, resolveTask,
} from '../services/healthhub/healthhubMonitorService.js';
import { syncCatalog, listCatalog, setCatalogStatus } from '../services/healthhub/healthhubCatalogService.js';
import { draftCatalogEntry } from '../services/healthhub/healthhubDraftService.js';
import { runAutomation, getAutomationStatus } from '../services/healthhub/healthhubAutomation.js';
import { askHealthHub, aiEnabled } from '../services/healthhub/healthhubAskService.js';
import {
  parseLang, withLanguage, listTranslations, getTranslation, saveTranslation, publishTranslation, unpublishTranslation,
} from '../services/healthhub/healthhubTranslationService.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SORTS = new Set(['name', 'popular', 'relevance']);

// Never log request bodies or user identifiers alongside content that was viewed.
const fail = (res, err, label) => {
  if (err instanceof HealthHubError) {
    return res.status(err.status).json({ success: false, message: err.message, ...(err.details && { details: err.details }) });
  }
  console.error(`HealthHub ${label} error:`, err.message);
  return res.status(500).json({ success: false, message: 'Internal server error' });
};

const wrap = (label, fn) => async (req, res) => {
  try { await fn(req, res); } catch (err) { fail(res, err, label); }
};

const bad = (res, message) => res.status(400).json({ success: false, message });
const notFound = (res, what = 'Condition') => res.status(404).json({ success: false, message: `${what} not found` });
const intParam = (v) => (/^\d+$/.test(String(v)) ? parseInt(v, 10) : null);

// ── Public ───────────────────────────────────────────────────────────────────

export const getCategories = wrap('categories', async (_req, res) => {
  res.json({ success: true, data: await listCategories() });
});

export const getCategory = wrap('category', async (req, res) => {
  if (!SLUG_RE.test(req.params.slug)) return notFound(res, 'Category');
  const category = await getCategoryBySlug(req.params.slug);
  if (!category) return notFound(res, 'Category');
  res.json({ success: true, data: category });
});

export const getConditions = wrap('conditions', async (req, res) => {
  const { category, letter, q, sort, page, limit, reviewed, body_system } = req.query;
  if (body_system !== undefined && !/^[\w &/-]{1,80}$/.test(String(body_system))) return bad(res, 'Invalid body_system');
  if (category !== undefined && !SLUG_RE.test(String(category))) return bad(res, 'Invalid category');
  if (letter !== undefined && !/^[A-Za-z]$/.test(String(letter))) return bad(res, 'letter must be a single A-Z character');
  if (sort !== undefined && !SORTS.has(String(sort))) return bad(res, 'sort must be one of name, popular, relevance');
  const result = await listConditions({
    category: category && String(category), letter: letter && String(letter), q: q && String(q),
    sort: sort && String(sort), page, limit,
    reviewed: reviewed === 'true' || reviewed === '1', bodySystem: body_system && String(body_system),
  });
  res.json({ success: true, data: result.items, pagination: result.pagination, meta: result.meta });
});

export const getSuggestions = wrap('suggest', async (req, res) => {
  res.json({ success: true, data: await suggest(req.query.q ? String(req.query.q) : '') });
});

export const getLetters = wrap('letters', async (_req, res) => {
  res.json({ success: true, data: await listLetters() });
});

export const getFeatured = wrap('featured', async (_req, res) => {
  res.json({ success: true, data: await listFeatured() });
});

export const getPopular = wrap('popular', async (_req, res) => {
  res.json({ success: true, data: await listPopular() });
});

export const getCondition = wrap('condition', async (req, res) => {
  if (!SLUG_RE.test(req.params.slug)) return notFound(res);
  const condition = await getConditionBySlug(req.params.slug);
  if (!condition) return notFound(res);
  // Fire-and-forget; a counting failure must not break reading.
  recordPublicView(condition.id, req.ip || 'unknown').catch(() => {});
  res.json({ success: true, data: await withLanguage(condition, req.query.lang) });
});

export const getRelated = wrap('related', async (req, res) => {
  if (!SLUG_RE.test(req.params.slug)) return notFound(res);
  res.json({ success: true, data: await listRelated(req.params.slug) });
});

// ── Authenticated user data (userId always comes from the verified token) ─────

export const postBookmark = wrap('bookmark-add', async (req, res) => {
  const id = await resolvePublicConditionId({ conditionId: req.body?.condition_id, slug: req.body?.slug });
  if (!id) return notFound(res);
  const created = await addBookmark(req.user.id, id);
  res.status(created ? 201 : 200).json({ success: true, data: { condition_id: id, bookmarked: true, already_saved: !created } });
});

export const getBookmarks = wrap('bookmark-list', async (req, res) => {
  const result = await listBookmarks(req.user.id, req.query);
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

export const getBookmarkIds = wrap('bookmark-ids', async (req, res) => {
  res.json({ success: true, data: await listBookmarkedIds(req.user.id) });
});

export const getBookmarkStatus = wrap('bookmark-status', async (req, res) => {
  const id = intParam(req.params.conditionId);
  if (!id) return bad(res, 'Invalid condition id');
  res.json({ success: true, data: { bookmarked: await isBookmarked(req.user.id, id) } });
});

export const deleteBookmark = wrap('bookmark-delete', async (req, res) => {
  const id = intParam(req.params.conditionId);
  if (!id) return bad(res, 'Invalid condition id');
  const removed = await removeBookmark(req.user.id, id);
  if (!removed) return notFound(res, 'Bookmark');
  res.json({ success: true, message: 'Bookmark removed' });
});

export const postRecentlyViewed = wrap('recent-add', async (req, res) => {
  const id = await resolvePublicConditionId({ conditionId: req.body?.condition_id, slug: req.body?.slug });
  if (!id) return notFound(res);
  await recordRecentlyViewed(req.user.id, id);
  res.status(201).json({ success: true });
});

export const getRecentlyViewed = wrap('recent-list', async (req, res) => {
  res.json({ success: true, data: await listRecentlyViewed(req.user.id, parseInt(req.query.limit, 10) || 10) });
});

export const deleteRecentlyViewed = wrap('recent-delete', async (req, res) => {
  const id = intParam(req.params.conditionId);
  if (!id) return bad(res, 'Invalid condition id');
  await removeRecentlyViewed(req.user.id, id);
  res.json({ success: true });
});

export const deleteAllRecentlyViewed = wrap('recent-clear', async (req, res) => {
  await clearRecentlyViewed(req.user.id);
  res.json({ success: true });
});

// ── Admin / editorial ────────────────────────────────────────────────────────

export const adminList = wrap('admin-list', async (req, res) => {
  const { status, q, page, limit, ids } = req.query;
  const idList = ids ? String(ids).split(',').map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50) : undefined;
  const result = await listAdminConditions({ status: status && String(status), q: q && String(q).slice(0, 100), page, limit, ids: idList });
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

export const adminPipelineDrafts = wrap('admin-pipeline-drafts', async (req, res) => {
  const result = await listPipelineDraftPreviews({
    q: req.query.q && String(req.query.q),
    page: req.query.page,
    limit: req.query.limit,
  });
  res.json({ success: true, data: result.items, pagination: result.pagination });
});

export const adminPipelineDraftPreview = wrap('admin-pipeline-draft-preview', async (req, res) => {
  if (!SLUG_RE.test(req.params.slug)) return notFound(res, 'Draft');
  const draft = await getPipelineDraftPreview(req.params.slug);
  if (!draft) return notFound(res, 'Draft');
  res.json({ success: true, data: draft });
});

export const adminGet = wrap('admin-get', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  const c = await getAdminCondition(id);
  if (!c) return notFound(res);
  res.json({ success: true, data: c });
});

export const adminCreate = wrap('admin-create', async (req, res) => {
  const errors = validateConditionPayload(req.body || {});
  if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  res.status(201).json({ success: true, data: await createCondition(req.body, req.user.id) });
});

export const adminUpdate = wrap('admin-update', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  const errors = validateConditionPayload(req.body || {}, { partial: true });
  if (errors.length) return res.status(400).json({ success: false, message: 'Validation failed', details: errors });
  res.json({ success: true, data: await updateCondition(id, req.body, req.user.id) });
});

export const adminTransition = (target, opts = {}) => wrap(`admin-${target}`, async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await transitionCondition(id, target, req.user.id, req.body?.note, opts) });
});

export const adminCategoryCreate = wrap('admin-cat-create', async (req, res) => {
  res.status(201).json({ success: true, data: await upsertCategory(null, req.body || {}) });
});

export const adminCategoryUpdate = wrap('admin-cat-update', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await upsertCategory(id, req.body || {}) });
});

export const adminSources = wrap('admin-sources', async (_req, res) => {
  res.json({ success: true, data: await listSources() });
});

export const adminSourceUpdate = wrap('admin-source-update', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await updateSource(id, req.body || {}) });
});

// ── Phase 2: editorial workflow ──────────────────────────────────────────────

export const adminMe = (req, res) => {
  const role = resolveRole(req);
  const rank = ROLE_RANK[role] ?? 0;
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: { role, can_edit: rank >= ROLE_RANK.OPERATIONS_TEAM, can_approve: rank >= ROLE_RANK.SUPER_ADMIN } });
};

export const adminReviewQueue = wrap('admin-queue', async (_req, res) => {
  res.json({ success: true, data: await getReviewQueue() });
});

export const adminVersions = wrap('admin-versions', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await listVersions(id) });
});

export const adminVersion = wrap('admin-version', async (req, res) => {
  const id = intParam(req.params.id); const vid = intParam(req.params.versionId);
  if (!id || !vid) return bad(res, 'Invalid id');
  const v = await getVersion(id, vid);
  if (!v) return notFound(res, 'Version');
  res.json({ success: true, data: v });
});

export const adminSourceCreate = wrap('admin-source-create', async (req, res) => {
  res.status(201).json({ success: true, data: await createSource(req.body || {}) });
});

export const adminDiscardRevision = wrap('admin-revision-discard', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await discardRevision(id, req.user.id) });
});

// ── Phase 3: continuous updates ──────────────────────────────────────────────

export const adminRollback = wrap('admin-rollback', async (req, res) => {
  const id = intParam(req.params.id); const vid = intParam(req.params.versionId);
  if (!id || !vid) return bad(res, 'Invalid id');
  res.json({ success: true, data: await rollbackToVersion(id, vid, req.user.id, req.body?.note) });
});

export const adminMonitorStatus = wrap('admin-monitor', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await getMonitorStatus() });
});

export const adminMonitorRun = wrap('admin-monitor-run', async (_req, res) => {
  res.json({ success: true, data: await runMonitor() });
});

// Phase 5: discovery + drafting automation
export const adminAutomationStatus = wrap('admin-automation', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await getAutomationStatus() });
});

export const adminAutomationRun = wrap('admin-automation-run', async (_req, res) => {
  res.json({ success: true, data: await runAutomation({ force: true }) });
});

export const adminCatalog = wrap('admin-catalog', async (req, res) => {
  const { status, source, q, page, limit } = req.query;
  res.set('Cache-Control', 'no-store');
  const out = await listCatalog({ status: status || 'new', source, q, page, limit });
  res.json({ success: true, data: out.items, pagination: out.pagination });
});

export const adminCatalogSync = wrap('admin-catalog-sync', async (_req, res) => {
  res.json({ success: true, data: await syncCatalog() });
});

export const adminCatalogDraft = wrap('admin-catalog-draft', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await draftCatalogEntry(id) });
});

export const adminCatalogSet = (action) => wrap(`admin-catalog-${action}`, async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await setCatalogStatus(id, action, req.body?.reason) });
});

export const adminTasks = wrap('admin-tasks', async (req, res) => {
  const { status, page, limit, condition_id } = req.query;
  res.set('Cache-Control', 'no-store');
  const out = await listTasks({ status, page, limit, conditionId: intParam(condition_id) });
  res.json({ success: true, data: out.items, open_count: out.open_count, pagination: out.pagination });
});

export const adminTaskCreate = wrap('admin-task-create', async (req, res) => {
  const cid = intParam(req.body?.condition_id);
  if (!cid) return bad(res, 'condition_id is required');
  res.status(201).json({ success: true, data: await createManualTask(cid, req.body?.reason, req.user.id) });
});

export const adminTaskResolve = (resolution) => wrap('admin-task-resolve', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await resolveTask(id, resolution, req.user.id, req.body?.note) });
});

// ── Phase 4: translations and the optional assistant ─────────────────────────

export const adminTranslations = wrap('admin-translations', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await listTranslations(id) });
});

export const adminTranslationGet = wrap('admin-translation', async (req, res) => {
  const id = intParam(req.params.id); const lang = parseLang(req.params.lang);
  if (!id || !lang) return bad(res, 'Invalid id or language');
  const t = await getTranslation(id, lang);
  if (!t) return notFound(res, 'Translation');
  res.json({ success: true, data: t });
});

export const adminTranslationSave = wrap('admin-translation-save', async (req, res) => {
  const id = intParam(req.params.id); const lang = parseLang(req.params.lang);
  if (!id || !lang) return bad(res, 'Invalid id or language');
  res.json({ success: true, data: await saveTranslation(id, lang, req.body || {}, req.user.id) });
});

export const adminTranslationPublish = wrap('admin-translation-publish', async (req, res) => {
  const id = intParam(req.params.id); const lang = parseLang(req.params.lang);
  if (!id || !lang) return bad(res, 'Invalid id or language');
  res.json({ success: true, data: await publishTranslation(id, lang, req.body?.reviewed_by, req.user.id) });
});

export const adminTranslationUnpublish = wrap('admin-translation-unpublish', async (req, res) => {
  const id = intParam(req.params.id); const lang = parseLang(req.params.lang);
  if (!id || !lang) return bad(res, 'Invalid id or language');
  res.json({ success: true, data: await unpublishTranslation(id, lang, req.user.id) });
});

export const askStatus = (_req, res) => res.json({ success: true, data: { enabled: aiEnabled() } });

export const ask = wrap('ask', async (req, res) => {
  const slug = req.body?.slug;
  if (slug !== undefined && (typeof slug !== 'string' || !SLUG_RE.test(slug))) return bad(res, 'Invalid slug');
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await askHealthHub(req.body?.question, slug) });
});

export const adminAcceptReview = wrap('admin-accept-review', async (req, res) => {
  const id = intParam(req.params.id);
  if (!id) return bad(res, 'Invalid id');
  res.json({ success: true, data: await acceptReview(id, req.user.id) });
});

export const adminAcceptAllReviews = wrap('admin-accept-all', async (req, res) => {
  res.json({ success: true, data: await acceptAllReviews(req.user.id) });
});
