import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import toast from "react-hot-toast";
import { Bookmark, Clock } from "lucide-react";
import { CardGridSkeleton, ConditionCard, Container, Disclaimer, EmptyState, ErrorState, HealthHubLayout, PaginationBar, SectionHeading } from "./shared";
import { errorMessage, hh, isLoggedIn } from "./api";
import type { ConditionCardData, Pagination } from "./api";

export default function HealthHubSaved() {
  const navigate = useNavigate();
  const [items, setItems] = useState<ConditionCardData[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [recent, setRecent] = useState<(ConditionCardData & { viewed_at: string })[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    if (!isLoggedIn()) { toast("Sign in to see your saved conditions."); navigate("/auth", { replace: true }); }
  }, [navigate]);

  const load = useCallback(async () => {
    if (!isLoggedIn()) return;
    setLoading(true);
    setError(null);
    try {
      const [b, r] = await Promise.all([hh.bookmarks(page), hh.recent(10)]);
      // If the last item on a later page was removed, step back a page.
      if (b.items.length === 0 && page > 1) { setPage(page - 1); return; }
      setItems(b.items);
      setPagination(b.pagination);
      setRecent(r);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const unsave = async (id: number) => {
    setBusy(id);
    try {
      await hh.removeBookmark(id);
      toast.success("Removed from saved");
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <HealthHubLayout>
      <Container className="py-8 pb-16 space-y-12">
        <section>
          <SectionHeading title="Saved conditions" />
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={load} />
          ) : items.length === 0 ? (
            <EmptyState
              title="Nothing saved yet"
              text="Tap the bookmark on any condition to keep it here for later."
              action={<Link to="/healthhub" className="inline-flex items-center gap-2 bg-indigo-600 text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-indigo-700"><Bookmark size={16} /> Explore conditions</Link>}
            />
          ) : (
            <>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((c) => (
                  <ConditionCard key={c.id} c={c} saved onToggle={unsave} busy={busy === c.id} />
                ))}
              </div>
              {pagination && <PaginationBar p={pagination} onPage={setPage} />}
            </>
          )}
        </section>

        {recent.length > 0 && (
          <section>
            <SectionHeading
              title="Recently viewed"
              action={
                <button
                  onClick={async () => { try { await hh.clearRecent(); setRecent([]); } catch (e) { toast.error(errorMessage(e)); } }}
                  className="text-sm font-semibold text-slate-500 hover:text-rose-600"
                >
                  Clear history
                </button>
              }
            />
            <ul className="divide-y divide-slate-100 bg-white border border-slate-100 rounded-2xl">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <Link to={`/healthhub/condition/${r.slug}`} className="min-w-0">
                    <span className="font-semibold text-slate-800 hover:text-indigo-600">{r.name}</span>
                    <span className="text-xs text-slate-400 ml-2">{r.category_name}</span>
                  </Link>
                  <span className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:flex items-center gap-1 text-xs text-slate-400"><Clock size={12} /> {new Date(r.viewed_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    <button
                      onClick={async () => { try { await hh.removeRecent(r.id); setRecent((x) => x.filter((y) => y.id !== r.id)); } catch (e) { toast.error(errorMessage(e)); } }}
                      className="text-xs font-semibold text-slate-400 hover:text-rose-600"
                      aria-label={`Remove ${r.name} from history`}
                    >
                      Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Disclaimer />
      </Container>
    </HealthHubLayout>
  );
}
