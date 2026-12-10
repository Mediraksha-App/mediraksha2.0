import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import api from "../../api/Api";

/* ── Types ─────────────────────────────────────────────────────────────────── */

export interface Pagination { page: number; limit: number; total: number; totalPages: number }

export interface ConditionCardData {
  id: number;
  name: string;
  slug: string;
  short_description: string;
  category_name: string;
  category_slug: string;
  category_icon?: string | null;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  body_system: string | null;
  icon: string | null;
  condition_count: number;
}

export interface Suggestion { name: string; slug: string; category_name: string; matched_alias: string | null }

export interface Reference {
  id: number;
  reference_title: string;
  reference_url: string;
  publication_date: string | null;
  access_date: string | null;
  attribution_text: string | null;
  licence_status: string;
  source_name: string | null;
}

export interface Section { section_type: string; title: string; content: string }

export type Freshness = "recently_reviewed" | "review_overdue" | "update_available" | "not_reviewed";

export interface ConditionDetail {
  id: number;
  name: string;
  slug: string;
  short_description: string;
  status: string;
  content_origin: string;
  review_status: "unreviewed" | "editorial_reviewed" | "medically_reviewed";
  reviewed_by: string | null;
  content_version: number;
  published_at: string | null;
  last_reviewed_at: string | null;
  next_review_due_at: string | null;
  updated_at: string;
  category_name: string;
  category_slug: string;
  freshness: Freshness;
  sections: Section[];
  references: Reference[];
  aliases: string[];
  /** True when a newer, not-yet-reviewed revision is shown in place of the live text. */
  showing_unreviewed_revision?: boolean;
  /** Language of the text returned ("en" unless a reviewed, current translation exists). */
  language?: string;
  available_languages?: string[];
  requested_language?: string;
  translation_unavailable?: boolean;
  translation?: { translated_by: string; reviewed_by: string; reviewed_at: string };
}

export interface SearchMeta { also_searched?: string[]; did_you_mean?: string; fuzzy?: boolean }

export interface AskSource { n: number; name: string; slug: string; reviewed_by: string | null; last_reviewed_at: string | null; references: { title: string; url: string }[] }
export interface AskResult { answer: string; insufficient: boolean; emergency?: boolean; sources: AskSource[]; disclaimer?: string }

export interface RelatedCondition extends ConditionCardData { relationship_type: string }

/* ── Editorial (admin) types ─────────────────────────────────────────────── */

export interface AdminMe { role: string; can_edit: boolean; can_approve: boolean }
export interface AdminListItem {
  id: number; name: string; slug: string; status: string; review_status: string; legal_status: string;
  content_origin: string; featured: boolean; content_version: number; updated_at: string;
  next_review_due_at: string | null; category_name: string;
}
export interface AdminSection { section_type: string; title?: string; content: string }
export interface AdminReference {
  source_id: number | null; reference_title: string; reference_url: string;
  publication_date?: string | null; access_date?: string | null; attribution_text?: string | null; licence_status: string;
}
export interface AdminRelated { condition_id: number; name?: string; relationship_type: string; review_status: string }
export interface AdminFields {
  name: string; slug: string; short_description: string; category_id: number; featured: boolean;
  content_origin: string; legal_status: string; review_status: string; reviewed_by: string | null;
  last_reviewed_at: string | null; next_review_due_at: string | null;
  sections: AdminSection[]; aliases: string[]; references: AdminReference[]; related: AdminRelated[];
}
export interface AdminCondition extends AdminFields {
  id: number; status: string; content_version: number; published_at: string | null; updated_at: string;
  pending_revision: { payload: Partial<AdminFields>; change_summary: string | null; status: string; updated_at: string } | null;
}
export interface PipelineDraftPreviewItem {
  id: number; name: string; slug: string; short_description: string; publication_status: string;
  review_status: string; content_version: number; updated_at: string; category_name: string;
  quality_score: number | null; pipeline_run_at: string | null;
}
export interface PipelineDraftPreview extends PipelineDraftPreviewItem {
  draft_status: string;
  draft_type: "pending_revision" | "draft";
  pipeline_status: string;
  quality: unknown;
  claim_map: unknown;
  seo_title: string | null;
  meta_description: string | null;
  article: {
    short_description: string;
    sections: AdminSection[];
    aliases: string[];
    references: AdminReference[];
  };
}
export interface Source {
  id: number; name: string; website_url: string; source_type: string; api_available: boolean; api_notes: string | null;
  licence_name: string | null; licence_url: string | null; commercial_reuse: string; reuse_permission_status: string;
  attribution_requirements: string | null; refresh_policy: string | null; terms_url: string | null;
  last_checked_at: string | null; is_active: boolean;
}
export interface VersionRow {
  id: number; version_number: number; status: string; change_summary: string | null; editor_id: number | null;
  reviewer_id: number | null; approval_status: string; created_at: string; published_at: string | null;
}
export interface ReviewTask {
  id: number; condition_id: number; condition_name: string; condition_slug: string; condition_status: string;
  source_id: number | null; source_name: string | null; task_type: "source_changed" | "review_due" | "manual";
  status: "open" | "done" | "dismissed"; reason: string; details: { url?: string; due?: string } | null;
  created_at: string; resolved_at: string | null; resolution_note: string | null;
}
export interface MonitorPage { url: string; source_id: number; source_name: string; status: "baseline" | "unchanged" | "changed" | "error"; http_status: number | null; error: string | null; checked_at: string; articles: number }
export interface MonitorSource { id: number; name: string; monitored: boolean; pages: number; last_checked: string | null; errors: number; changed: number }
export interface MonitorStatus {
  scheduler: { enabled: boolean; interval_hours: number; last_scheduled_run: { at: string; checked: number; changed: number; errors: number } | null };
  last_check_at: string | null; sources: MonitorSource[]; pages: MonitorPage[];
}
export interface CatalogTopic { id: number; source_key: "nhs" | "medlineplus" | "who"; title: string; url: string; status: "new" | "linked" | "drafted" | "ignored" | "removed"; condition_id: number | null; condition_name: string | null; topic_groups: string[]; skip_reason: string | null; draft_attempts: number; draft_error: string | null; first_seen_at: string; last_drafted_at: string | null }
export interface AutomationStatus {
  config: { monitor: boolean; discovery: boolean; drafting: boolean; ai_key_present: boolean; ai_provider: string | null; auto_publish: boolean; drafts_per_run: number; interval_hours: number };
  catalog: { by_source: Record<string, Record<string, number>>; last_synced_at: string | null };
  last_run: { started_at: string; finished_at: string } | null;
}
export interface CatalogSync { sources: Record<string, { found: number; added: number; error: string | null }>; new_topics: number; linked: number; removed: number }
export interface MonitorRun { checked: number; baseline: number; unchanged: number; changed: number; errors: number; tasks_created: number }
export interface ReviewQueue {
  pending_review: AdminListItem[]; awaiting_publish: AdminListItem[]; needs_update: AdminListItem[];
  review_overdue: AdminListItem[]; drafts: AdminListItem[]; unreviewed_live: AdminListItem[]; counts: Record<string, number>;
}

/* ── API ───────────────────────────────────────────────────────────────────── */

export interface ListParams {
  category?: string; letter?: string; q?: string; sort?: string; page?: number; limit?: number; reviewed?: boolean;
}

const clean = (p: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== ""));

export const hh = {
  categories: () => api.get<{ data: Category[] }>("/healthhub/categories").then((r) => r.data.data),
  category: (slug: string) => api.get<{ data: Category }>(`/healthhub/categories/${slug}`).then((r) => r.data.data),
  letters: () => api.get<{ data: { letter: string; count: number }[] }>("/healthhub/letters").then((r) => r.data.data),
  featured: () => api.get<{ data: ConditionCardData[] }>("/healthhub/conditions/featured").then((r) => r.data.data),
  popular: () => api.get<{ data: ConditionCardData[] }>("/healthhub/conditions/popular").then((r) => r.data.data),
  suggest: (q: string) => api.get<{ data: Suggestion[] }>("/healthhub/search/suggest", { params: { q } }).then((r) => r.data.data),
  list: (p: ListParams) =>
    api.get<{ data: ConditionCardData[]; pagination: Pagination; meta?: SearchMeta }>("/healthhub/conditions", { params: clean({ ...p }) })
      .then((r) => ({ items: r.data.data, pagination: r.data.pagination, meta: r.data.meta ?? {} })),
  condition: (slug: string, lang?: string) =>
    api.get<{ data: ConditionDetail }>(`/healthhub/conditions/${slug}`, { params: clean({ lang }) }).then((r) => r.data.data),
  askStatus: () => api.get<{ data: { enabled: boolean } }>("/healthhub/ask/status").then((r) => r.data.data.enabled),
  ask: (question: string, slug?: string) => api.post<{ data: AskResult }>("/healthhub/ask", { question, slug }).then((r) => r.data.data),
  related: (slug: string) => api.get<{ data: RelatedCondition[] }>(`/healthhub/conditions/${slug}/related`).then((r) => r.data.data),
  bookmarkIds: () => api.get<{ data: number[] }>("/healthhub/bookmarks/ids").then((r) => r.data.data),
  bookmarks: (page = 1) =>
    api.get<{ data: (ConditionCardData & { bookmarked_at: string })[]; pagination: Pagination }>("/healthhub/bookmarks", { params: { page, limit: 12 } })
      .then((r) => ({ items: r.data.data, pagination: r.data.pagination })),
  addBookmark: (condition_id: number) => api.post("/healthhub/bookmarks", { condition_id }),
  removeBookmark: (id: number) => api.delete(`/healthhub/bookmarks/${id}`),
  recent: (limit = 10) => api.get<{ data: (ConditionCardData & { viewed_at: string })[] }>("/healthhub/recently-viewed", { params: { limit } }).then((r) => r.data.data),
  trackView: (slug: string) => api.post("/healthhub/recently-viewed", { slug }),
  removeRecent: (id: number) => api.delete(`/healthhub/recently-viewed/${id}`),
  clearRecent: () => api.delete("/healthhub/recently-viewed"),
  adminMe: () => api.get<{ data: AdminMe }>("/healthhub/admin/me").then((r) => r.data.data),
  adminQueue: () => api.get<{ data: ReviewQueue }>("/healthhub/admin/review-queue").then((r) => r.data.data),
  adminPipelineDrafts: (p: { q?: string; page?: number; limit?: number } = {}) =>
    api.get<{ data: PipelineDraftPreviewItem[]; pagination: Pagination }>("/healthhub/admin/pipeline-drafts", { params: clean({ limit: 20, ...p }) })
      .then((r) => ({ items: r.data.data, pagination: r.data.pagination })),
  adminPipelineDraftPreview: (slug: string) =>
    api.get<{ data: PipelineDraftPreview }>(`/healthhub/admin/pipeline-drafts/${encodeURIComponent(slug)}`).then((r) => r.data.data),
  adminList: (p: { status?: string; q?: string; page?: number; limit?: number; ids?: number[] }) =>
    api.get<{ data: AdminListItem[]; pagination: Pagination }>("/healthhub/admin/conditions", { params: clean({ ...p, ids: p.ids?.join(",") }) })
      .then((r) => ({ items: r.data.data, pagination: r.data.pagination })),
  adminGet: (id: number | string) => api.get<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}`).then((r) => r.data.data),
  adminCreate: (body: Partial<AdminFields> & { change_summary?: string }) => api.post<{ data: AdminCondition }>("/healthhub/admin/conditions", body).then((r) => r.data.data),
  adminUpdate: (id: number, body: Partial<AdminFields> & { change_summary?: string }) => api.put<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}`, body).then((r) => r.data.data),
  adminAction: (id: number, action: string, note?: string) => api.post<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}/${action}`, { note }).then((r) => r.data.data),
  adminDiscardRevision: (id: number) => api.delete<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}/revision`).then((r) => r.data.data),
  adminVersions: (id: number) => api.get<{ data: VersionRow[] }>(`/healthhub/admin/conditions/${id}/versions`).then((r) => r.data.data),
  adminAcceptReview: (id: number) => api.post<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}/accept-review`).then((r) => r.data.data),
  adminAcceptAllReviews: () => api.post<{ data: { accepted: number; by: string } }>("/healthhub/admin/accept-reviews").then((r) => r.data.data),
  adminRollback: (id: number, versionId: number, note: string) =>
    api.post<{ data: AdminCondition }>(`/healthhub/admin/conditions/${id}/versions/${versionId}/rollback`, { note }).then((r) => r.data.data),
  adminTasks: (p: { status?: string; page?: number; condition_id?: number } = {}) =>
    api.get<{ data: ReviewTask[]; open_count: number; pagination: Pagination }>("/healthhub/admin/tasks", { params: clean({ limit: 20, ...p }) })
      .then((r) => ({ items: r.data.data, open: r.data.open_count, pagination: r.data.pagination })),
  adminTaskCreate: (condition_id: number, reason: string) => api.post<{ data: ReviewTask }>("/healthhub/admin/tasks", { condition_id, reason }).then((r) => r.data.data),
  adminTaskResolve: (id: number, resolution: "done" | "dismiss", note: string) => api.post<{ data: ReviewTask }>(`/healthhub/admin/tasks/${id}/${resolution}`, { note }).then((r) => r.data.data),
  adminMonitor: () => api.get<{ data: MonitorStatus }>("/healthhub/admin/monitor").then((r) => r.data.data),
  adminMonitorRun: () => api.post<{ data: MonitorRun }>("/healthhub/admin/monitor/run", undefined, { timeout: 600000 }).then((r) => r.data.data),
  adminAutomation: () => api.get<{ data: AutomationStatus }>("/healthhub/admin/automation").then((r) => r.data.data),
  adminAutomationRun: () => api.post<{ data: unknown }>("/healthhub/admin/automation/run", undefined, { timeout: 900000 }).then((r) => r.data.data),
  adminCatalog: (p: { status?: string; source?: string; q?: string; page?: number } = {}) =>
    api.get<{ data: CatalogTopic[]; pagination: Pagination }>("/healthhub/admin/catalog", { params: clean({ limit: 25, ...p }) })
      .then((r) => ({ items: r.data.data, pagination: r.data.pagination })),
  adminCatalogSync: () => api.post<{ data: CatalogSync }>("/healthhub/admin/catalog/sync", undefined, { timeout: 300000 }).then((r) => r.data.data),
  adminCatalogDraft: (id: number) => api.post<{ data: { result: string; message?: string } }>(`/healthhub/admin/catalog/${id}/draft`, undefined, { timeout: 300000 }).then((r) => r.data.data),
  adminCatalogSet: (id: number, action: "ignore" | "restore", reason?: string) => api.post(`/healthhub/admin/catalog/${id}/${action}`, { reason }).then((r) => r.data.data),
  adminSources: () => api.get<{ data: Source[] }>("/healthhub/admin/sources").then((r) => r.data.data),
  adminSourceCreate: (body: Partial<Source>) => api.post<{ data: Source }>("/healthhub/admin/sources", body).then((r) => r.data.data),
  adminSourceUpdate: (id: number, body: Partial<Source>) => api.put<{ data: Source }>(`/healthhub/admin/sources/${id}`, body).then((r) => r.data.data),
};

export const errorMessage = (err: unknown, fallback = "Something went wrong. Please try again.") => {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message || fallback;
};

/** Per-field validation messages returned by the API (e.g. why publishing was refused). */
export const errorDetails = (err: unknown): string[] => {
  const d = (err as { response?: { data?: { details?: unknown } } })?.response?.data?.details;
  return Array.isArray(d) ? d.map(String) : [];
};

export const isLoggedIn = () => typeof window !== "undefined" && !!localStorage.getItem("token");

export const useDebounced = <T,>(value: T, delay = 300): T => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
};

/* ── Bookmarks hook (shared by listing cards and detail page) ──────────────── */

export const useBookmarks = () => {
  const navigate = useNavigate();
  const [ids, setIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    if (!isLoggedIn()) return;
    hh.bookmarkIds().then((list) => setIds(new Set(list))).catch(() => { /* expired or non-patient token */ });
  }, []);

  const toggle = useCallback(async (id: number) => {
    if (!isLoggedIn()) {
      toast("Sign in to save conditions.");
      navigate("/auth");
      return;
    }
    setBusy(id);
    const has = ids.has(id);
    try {
      if (has) await hh.removeBookmark(id); else await hh.addBookmark(id);
      setIds((prev) => {
        const next = new Set(prev);
        if (has) next.delete(id); else next.add(id);
        return next;
      });
      toast.success(has ? "Removed from saved" : "Saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }, [ids, navigate]);

  return { ids, toggle, busy };
};

const TONES = [
  "bg-rose-50 text-rose-600", "bg-violet-50 text-violet-600", "bg-sky-50 text-sky-600", "bg-amber-50 text-amber-600",
  "bg-emerald-50 text-emerald-600", "bg-indigo-50 text-indigo-600", "bg-pink-50 text-pink-600", "bg-teal-50 text-teal-600",
];
export const toneFor = (id: number) => TONES[id % TONES.length];

export const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;

/** True when the server has the optional question assistant switched on. */
export const useAskEnabled = (): boolean => {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    hh.askStatus().then((v) => { if (live) setOn(v); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return on;
};

/** undefined while loading, null when the user has no editorial access. */
export const useEditorAccess = (): AdminMe | null | undefined => {
  const [access, setAccess] = useState<AdminMe | null | undefined>(isLoggedIn() ? undefined : null);
  useEffect(() => {
    if (!isLoggedIn()) return;
    let live = true;
    hh.adminMe().then((m) => { if (live) setAccess(m.can_edit ? m : null); }).catch(() => { if (live) setAccess(null); });
    return () => { live = false; };
  }, []);
  return access;
};
