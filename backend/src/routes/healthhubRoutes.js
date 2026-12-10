import express from 'express';
import rateLimit from 'express-rate-limit';
import authVerify, { userVerify } from '../middlewares/authVerify.js';
import { requireRole, ROLES } from '../middlewares/roleAuth.js';
import * as h from '../controllers/healthhubController.js';

const router = express.Router();

// Search is the most expensive public endpoint: give it its own tighter limit.
const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many searches. Please slow down.' },
});

// Doctor accounts live in a different table and must never reach user-owned data
// or editorial tools (their ids could otherwise collide with user ids).
const patientOnly = [authVerify, userVerify];
const blockDoctor = (req, res, next) =>
  req.user?.role === 'doctor' ? res.status(403).json({ success: false, message: 'Access denied' }) : next();
// A monitoring run makes outbound requests: allow only a few manual runs per hour.
const monitorLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many monitoring runs. Try again later.' },
});

// The assistant costs money per call and receives free text: keep it tight.
const askLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'You have asked a lot of questions. Please try again in a few minutes.' },
});

const editorGuard = [authVerify, blockDoctor, requireRole(ROLES.OPERATIONS_TEAM)];
const approverGuard = [authVerify, blockDoctor, requireRole(ROLES.SUPER_ADMIN)];
const privateNoStore = (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
};

// ── Public discovery (published content only) ────────────────────────────────
router.get('/categories', h.getCategories);
router.get('/categories/:slug', h.getCategory);
router.get('/letters', h.getLetters);
router.get('/search/suggest', searchLimiter, h.getSuggestions);
// NOTE: fixed paths must be declared before /conditions/:slug
router.get('/conditions', searchLimiter, h.getConditions);
router.get('/conditions/featured', h.getFeatured);
router.get('/conditions/popular', h.getPopular);
router.get('/conditions/:slug', h.getCondition);
router.get('/conditions/:slug/related', h.getRelated);

// ── Signed-in patient data ───────────────────────────────────────────────────
router.get('/bookmarks', ...patientOnly, h.getBookmarks);
router.post('/bookmarks', ...patientOnly, h.postBookmark);
router.get('/bookmarks/ids', ...patientOnly, h.getBookmarkIds);
router.get('/bookmarks/:conditionId/status', ...patientOnly, h.getBookmarkStatus);
router.delete('/bookmarks/:conditionId', ...patientOnly, h.deleteBookmark);

router.get('/recently-viewed', ...patientOnly, h.getRecentlyViewed);
router.post('/recently-viewed', ...patientOnly, h.postRecentlyViewed);
router.delete('/recently-viewed', ...patientOnly, h.deleteAllRecentlyViewed);
router.delete('/recently-viewed/:conditionId', ...patientOnly, h.deleteRecentlyViewed);

router.get('/ask/status', h.askStatus);
router.post('/ask', ...patientOnly, askLimiter, h.ask);

// ── Editorial administration ─────────────────────────────────────────────────
router.get('/admin/me', authVerify, blockDoctor, h.adminMe);
router.get('/admin/review-queue', ...editorGuard, h.adminReviewQueue);
router.get('/admin/pipeline-drafts', privateNoStore, ...editorGuard, h.adminPipelineDrafts);
router.get('/admin/pipeline-drafts/:slug', privateNoStore, ...editorGuard, h.adminPipelineDraftPreview);
router.get('/admin/conditions', ...editorGuard, h.adminList);
router.post('/admin/conditions', ...editorGuard, h.adminCreate);
router.get('/admin/conditions/:id', ...editorGuard, h.adminGet);
router.put('/admin/conditions/:id', ...editorGuard, h.adminUpdate);
router.post('/admin/conditions/:id/submit-review', ...editorGuard, h.adminTransition('pending_review'));
router.delete('/admin/conditions/:id/revision', ...editorGuard, h.adminDiscardRevision);
router.get('/admin/conditions/:id/versions', ...editorGuard, h.adminVersions);
router.get('/admin/conditions/:id/versions/:versionId', ...editorGuard, h.adminVersion);
// Rejecting a submission requires a written reason, kept in history.
router.post('/admin/conditions/:id/reject', ...editorGuard, h.adminTransition('draft', { requireNote: true }));
router.post('/admin/conditions/:id/return-to-draft', ...editorGuard, h.adminTransition('draft'));
router.post('/admin/conditions/:id/needs-update', ...editorGuard, h.adminTransition('needs_update'));
router.post('/admin/conditions/:id/archive', ...editorGuard, h.adminTransition('archived'));
// Separation of duties: approving and publishing require the highest role.
router.post('/admin/conditions/:id/approve', ...approverGuard, h.adminTransition('approved'));
router.post('/admin/conditions/:id/publish', ...approverGuard, h.adminTransition('published'));
router.post('/admin/conditions/:id/accept-review', ...approverGuard, h.adminAcceptReview);
router.post('/admin/accept-reviews', ...approverGuard, h.adminAcceptAllReviews);

// Phase 3: continuous updates (source monitoring, review tasks, rollback)
router.get('/admin/monitor', ...editorGuard, h.adminMonitorStatus);
router.post('/admin/monitor/run', ...approverGuard, monitorLimiter, h.adminMonitorRun);
router.get('/admin/automation', ...editorGuard, h.adminAutomationStatus);
router.post('/admin/automation/run', ...approverGuard, monitorLimiter, h.adminAutomationRun);
router.get('/admin/catalog', ...editorGuard, h.adminCatalog);
router.post('/admin/catalog/sync', ...approverGuard, monitorLimiter, h.adminCatalogSync);
router.post('/admin/catalog/:id/draft', ...approverGuard, monitorLimiter, h.adminCatalogDraft);
router.post('/admin/catalog/:id/ignore', ...editorGuard, h.adminCatalogSet('ignore'));
router.post('/admin/catalog/:id/restore', ...editorGuard, h.adminCatalogSet('restore'));
router.get('/admin/tasks', ...editorGuard, h.adminTasks);
router.post('/admin/tasks', ...editorGuard, h.adminTaskCreate);
router.post('/admin/tasks/:id/done', ...editorGuard, h.adminTaskResolve('done'));
router.post('/admin/tasks/:id/dismiss', ...editorGuard, h.adminTaskResolve('dismissed'));
router.post('/admin/conditions/:id/versions/:versionId/rollback', ...approverGuard, h.adminRollback);

router.get('/admin/conditions/:id/translations', ...editorGuard, h.adminTranslations);
router.get('/admin/conditions/:id/translations/:lang', ...editorGuard, h.adminTranslationGet);
router.put('/admin/conditions/:id/translations/:lang', ...editorGuard, h.adminTranslationSave);
router.post('/admin/conditions/:id/translations/:lang/publish', ...approverGuard, h.adminTranslationPublish);
router.post('/admin/conditions/:id/translations/:lang/unpublish', ...editorGuard, h.adminTranslationUnpublish);

router.post('/admin/categories', ...editorGuard, h.adminCategoryCreate);
router.put('/admin/categories/:id', ...editorGuard, h.adminCategoryUpdate);
router.get('/admin/sources', ...editorGuard, h.adminSources);
router.post('/admin/sources', ...approverGuard, h.adminSourceCreate);
router.put('/admin/sources/:id', ...approverGuard, h.adminSourceUpdate);

export default router;
