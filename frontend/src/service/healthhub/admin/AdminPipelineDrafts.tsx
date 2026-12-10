import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CardGridSkeleton, EmptyState, ErrorState, PaginationBar } from "../shared";
import { errorMessage, formatDate, hh, useDebounced } from "../api";
import type { Pagination, PipelineDraftPreviewItem } from "../api";
import AdminShell, { StatusBadge } from "./AdminShell";

export default function AdminPipelineDrafts() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const q = useDebounced(search.trim(), 350);
  const [items, setItems] = useState<PipelineDraftPreviewItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const setParam = (key: string, value: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    return next;
  }, { replace: true });

  useEffect(() => {
    if (q !== (params.get("q") ?? "")) setParam("q", q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    let active = true;
    hh.adminPipelineDrafts({
      q: params.get("q") || undefined,
      page,
      limit: 20,
    })
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setPagination(result.pagination);
        setError(null);
      })
      .catch((e: unknown) => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params, page, retry]);

  const retryLoad = () => {
    setLoading(true);
    setError(null);
    setRetry((value) => value + 1);
  };

  return (
    <AdminShell title="Clinical review previews">
      <aside role="note" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Awaiting clinical approval — not approved for patients.</strong>
        {" "}This is a restricted, read-only preview for editorial reviewers. Viewing an article here does not approve or publish it.
      </aside>
      <div className="mb-5">
        <input
          aria-label="Search clinical review previews"
          placeholder="Search by article name…"
          value={search}
          onChange={(event) => { setLoading(true); setSearch(event.target.value); }}
          maxLength={100}
          className="w-64 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      {loading ? <CardGridSkeleton count={3} /> : error ? <ErrorState message={error} onRetry={retryLoad} /> : items.length === 0 ? (
        <EmptyState title="No clinical review previews found" text="Try another search." />
      ) : (
        <>
          <div className="mb-3 text-sm text-slate-500">{pagination?.total ?? items.length} articles awaiting clinical approval</div>
          <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3">Article</th>
                  <th className="px-3">Current publication state</th>
                  <th className="px-3">Review status</th>
                  <th className="px-3">Pipeline score</th>
                  <th className="px-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <Link to={`/healthhub/admin/pipeline-drafts/${encodeURIComponent(item.slug)}`} className="font-semibold text-slate-800 hover:text-indigo-600">
                        {item.name}
                      </Link>
                      <div className="text-xs text-slate-400">{item.category_name}</div>
                    </td>
                    <td className="px-3"><StatusBadge status={item.publication_status} /></td>
                    <td className="px-3 text-slate-600">{(item.review_status || "unreviewed").replace(/_/g, " ")}</td>
                    <td className="px-3 text-slate-600">{item.quality_score ?? "—"}</td>
                    <td className="px-3 text-slate-500">{formatDate(item.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination && <PaginationBar p={pagination} onPage={(next) => { setLoading(true); setParam("page", next === 1 ? "" : String(next)); }} />}
        </>
      )}
    </AdminShell>
  );
}
