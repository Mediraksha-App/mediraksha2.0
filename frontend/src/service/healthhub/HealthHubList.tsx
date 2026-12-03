import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { AlphabetStrip, BackLink, CardGridSkeleton, ClearChip, ConditionCard, Container, Disclaimer, EmptyState, ErrorState, HealthHubLayout, PaginationBar, CategoryIcon } from "./shared";
import { errorMessage, hh, toneFor, useBookmarks, useDebounced } from "./api";
import type { Category, ConditionCardData, Pagination, SearchMeta } from "./api";
import { Search } from "lucide-react";

/**
 * Serves both:
 *   /healthhub/category/:slug  (a category, fixed)
 *   /healthhub/conditions      (all conditions; ?q= ?letter= ?category=)
 * Filters live in the URL so results are shareable and survive refresh/back.
 */
export default function HealthHubList() {
  const { slug } = useParams<{ slug?: string }>();
  const [params, setParams] = useSearchParams();
  const { ids, toggle, busy } = useBookmarks();

  const q = params.get("q") ?? "";
  const letter = params.get("letter") ?? "";
  const sort = params.get("sort") ?? "";
  const reviewedOnly = params.get("reviewed") === "1";
  const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
  const categorySlug = slug ?? params.get("category") ?? "";

  const [searchInput, setSearchInput] = useState(q);
  const debouncedSearch = useDebounced(searchInput.trim(), 350);

  const [items, setItems] = useState<ConditionCardData[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [meta, setMeta] = useState<SearchMeta>({});
  const [category, setCategory] = useState<Category | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [letters, setLetters] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const update = useCallback((changes: Record<string, string | null>, resetPage = true) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(changes)) {
        if (v) next.set(k, v); else next.delete(k);
      }
      if (resetPage) next.delete("page");
      return next;
    }, { replace: true });
  }, [setParams]);

  // Keep the box in sync with back/forward navigation.
  useEffect(() => { setSearchInput(q); }, [q]);

  // Push debounced search text into the URL.
  useEffect(() => {
    if (debouncedSearch !== q) update({ q: debouncedSearch || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    hh.letters().then((l) => setLetters(new Set(l.map((x) => x.letter)))).catch(() => undefined);
    if (!slug) hh.categories().then(setCategories).catch(() => undefined);
  }, [slug]);

  useEffect(() => {
    if (!slug) { setCategory(null); return; }
    hh.category(slug).then(setCategory).catch(() => setCategory(null));
  }, [slug]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await hh.list({
        category: categorySlug || undefined, letter: letter || undefined, q: q || undefined,
        sort: sort || undefined, page, limit: 12, reviewed: reviewedOnly || undefined,
      });
      setMeta(r.meta);
      setItems(r.items);
      setPagination(r.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [categorySlug, letter, q, sort, page, reviewedOnly]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [page]);

  const title = category?.name ?? (q ? `Results for “${q}”` : letter ? `Conditions starting with ${letter}` : "All conditions");
  const hasFilters = !!(q || letter || (!slug && categorySlug));

  return (
    <HealthHubLayout>
      <Container className="py-8 pb-16">
        <BackLink to="/healthhub" label="HealthHub" />

        <header className="mt-5 mb-6 flex flex-col md:flex-row md:items-end md:justify-between gap-5">
          <div className="flex items-start gap-4">
            {category && (
              <div className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center ${toneFor(category.id)}`}>
                <CategoryIcon icon={category.icon} />
              </div>
            )}
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">{title}</h1>
              {category?.description && <p className="text-slate-500 mt-1">{category.description}</p>}
              {pagination && !loading && (
                <p className="text-sm text-slate-500 mt-1" aria-live="polite">
                  {pagination.total} {pagination.total === 1 ? "condition" : "conditions"}
                </p>
              )}
            </div>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="search"
              aria-label={slug ? "Search within this category" : "Search conditions"}
              placeholder={slug ? "Search within this category…" : "Search conditions…"}
              value={searchInput}
              maxLength={100}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </header>

        {/* Filters */}
        <div className="space-y-4 mb-6">
          <AlphabetStrip available={letters} active={letter || undefined} onSelect={(l) => update({ letter: l === letter ? null : l })} />

          <div className="flex flex-wrap items-center gap-3">
            {!slug && (
              <select
                aria-label="Filter by category"
                value={categorySlug}
                onChange={(e) => update({ category: e.target.value || null })}
                className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">All categories</option>
                {categories.filter((c) => c.condition_count > 0).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            )}
            <select
              aria-label="Sort"
              value={sort || (q ? "relevance" : "name")}
              onChange={(e) => update({ sort: e.target.value })}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {q && <option value="relevance">Most relevant</option>}
              <option value="name">A–Z</option>
              <option value="popular">Most viewed</option>
            </select>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 font-semibold">
              <input type="checkbox" checked={reviewedOnly} onChange={(e) => update({ reviewed: e.target.checked ? "1" : null })} />
              Reviewed articles only
            </label>
            {letter && <ClearChip label={`Letter ${letter}`} onClear={() => update({ letter: null })} />}
            {q && <ClearChip label={`“${q}”`} onClear={() => { setSearchInput(""); update({ q: null }); }} />}
            {!slug && categorySlug && <ClearChip label="Category filter" onClear={() => update({ category: null })} />}
          </div>
        </div>

        {!loading && !error && meta.fuzzy && meta.did_you_mean && (
          <p role="status" className="mb-4 text-sm text-slate-700 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-2.5">
            No exact match for “{q}”. Showing close matches. Did you mean <strong>{meta.did_you_mean}</strong>?
          </p>
        )}
        {!loading && !error && meta.also_searched && meta.also_searched.length > 0 && (
          <p role="status" className="mb-4 text-sm text-slate-600">Also searched for: {meta.also_searched.join(", ")}.</p>
        )}

        {/* Results */}
        {loading ? (
          <CardGridSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : items.length === 0 ? (
          <EmptyState
            title={letter && !q ? `No diseases found starting with “${letter}”` : "No matching conditions found"}
            text={hasFilters ? "Try a different spelling, a common name, or clear your filters." : "Check back soon: we're adding reviewed health information."}
            action={hasFilters ? (
              <Link to={slug ? `/healthhub/category/${slug}` : "/healthhub/conditions"} className="text-sm font-bold text-indigo-600 hover:underline">
                Clear filters
              </Link>
            ) : undefined}
          />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((c) => (
                <ConditionCard key={c.id} c={c} saved={ids.has(c.id)} onToggle={toggle} busy={busy === c.id} />
              ))}
            </div>
            {pagination && <PaginationBar p={pagination} onPage={(n) => update({ page: n === 1 ? null : String(n) }, false)} />}
          </>
        )}

        <Disclaimer className="mt-12" />
      </Container>
    </HealthHubLayout>
  );
}
