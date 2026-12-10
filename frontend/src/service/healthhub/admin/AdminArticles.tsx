import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import { CardGridSkeleton, EmptyState, ErrorState, PaginationBar } from "../shared";
import { errorMessage, formatDate, hh, useDebounced } from "../api";
import type { AdminListItem, Pagination } from "../api";
import AdminShell, { StatusBadge, statusLabel } from "./AdminShell";

const STATUSES = ["draft", "pending_review", "approved", "published", "needs_update", "archived"];

export default function AdminArticles() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const q = useDebounced(search.trim(), 350);
  const [items, setItems] = useState<AdminListItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setParam = (k: string, v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set(k, v); else n.delete(k); if (k !== "page") n.delete("page"); return n; }, { replace: true });
  useEffect(() => { if (q !== (params.get("q") ?? "")) setParam("q", q); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const r = await hh.adminList({ status: status || undefined, q: params.get("q") || undefined, page, limit: 20 });
      setItems(r.items); setPagination(r.pagination);
    } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); }
  }, [status, params, page]);
  useEffect(() => { load(); }, [load]);

  return (
    <AdminShell title="All articles">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <input aria-label="Search articles" placeholder="Search by name…" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100}
          className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        <select aria-label="Filter by status" value={status} onChange={(e) => setParam("status", e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
        <Link to="/healthhub/admin/articles/new" className="ml-auto inline-flex items-center gap-1.5 bg-indigo-600 text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-indigo-700">
          <Plus size={16} /> New article
        </Link>
      </div>
      {loading ? <CardGridSkeleton count={3} /> : error ? <ErrorState message={error} onRetry={load} /> : items.length === 0 ? (
        <EmptyState title="No articles found" text="Try a different search or status." />
      ) : (
        <>
          <div className="bg-white border border-slate-100 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                <tr><th className="px-5 py-3">Article</th><th className="px-3">Status</th><th className="px-3">Review</th><th className="px-3">Version</th><th className="px-3">Updated</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3"><Link to={`/healthhub/admin/articles/${c.id}`} className="font-semibold text-slate-800 hover:text-indigo-600">{c.name}</Link><div className="text-xs text-slate-400">{c.category_name}</div></td>
                    <td className="px-3"><StatusBadge status={c.status} /></td>
                    <td className="px-3 text-slate-600">{c.review_status.replace("_", " ")}</td>
                    <td className="px-3 text-slate-600">v{c.content_version}</td>
                    <td className="px-3 text-slate-500">{formatDate(c.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination && <PaginationBar p={pagination} onPage={(n) => setParam("page", n === 1 ? "" : String(n))} />}
        </>
      )}
    </AdminShell>
  );
}
