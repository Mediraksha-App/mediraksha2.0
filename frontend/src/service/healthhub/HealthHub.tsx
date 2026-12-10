import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import { Clock, X } from "lucide-react";
import { AlphabetStrip, CardGridSkeleton, CategoryCard, ConditionCard, Container, Disclaimer, EmptyState, ErrorState, HealthHubLayout, SearchBox, SectionHeading } from "./shared";
import { errorMessage, hh, isLoggedIn, useBookmarks } from "./api";
import type { Category, ConditionCardData } from "./api";

type Recent = ConditionCardData & { viewed_at: string };

export default function HealthHub() {
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [letters, setLetters] = useState<Set<string>>(new Set());
  const [featured, setFeatured] = useState<ConditionCardData[]>([]);
  const [popular, setPopular] = useState<ConditionCardData[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { ids, toggle, busy } = useBookmarks();

  const load = useCallback(async () => {
    setError(null);
    setCategories(null);
    try {
      const [cats, lets, feat, pop] = await Promise.all([hh.categories(), hh.letters(), hh.featured(), hh.popular()]);
      setCategories(cats);
      setLetters(new Set(lets.map((l) => l.letter)));
      setFeatured(feat);
      setPopular(pop);
    } catch (err) {
      console.error("HealthHub load failed:", err);
      setError(errorMessage(err, "We couldn't reach the HealthHub library."));
    }
    if (isLoggedIn()) hh.recent(6).then(setRecent).catch(() => setRecent([]));
  }, []);

  useEffect(() => { load(); }, [load]);

  const removeRecent = async (id: number) => {
    try {
      await hh.removeRecent(id);
      setRecent((r) => r.filter((x) => x.id !== id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const visibleCategories = (categories ?? []).filter((c) => c.condition_count > 0);

  return (
    <HealthHubLayout>
      {/* Intro + search */}
      <section className="bg-linear-to-b from-indigo-50/70 to-slate-50">
        <Container className="py-12 md:py-16 text-center">
          <p className="text-xs font-black uppercase tracking-widest text-indigo-600 mb-3">MediRaksha HealthHub</p>
          <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">
            Understand your health, one condition at a time
          </h1>
          <p className="mt-4 text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Look up diseases and medical conditions in plain language: symptoms, causes, risk factors, diagnosis, treatment
            approaches and when to see a doctor, with references to trusted health organisations.
          </p>
          <div className="mt-8 max-w-2xl mx-auto text-left">
            <SearchBox autoFocus={false} />
          </div>
        </Container>
      </section>

      <Container className="pb-16 space-y-14">
        {error && <ErrorState message={error} onRetry={load} />}

        {/* A-Z (every letter is clickable; letters without articles show an empty result) */}
        <section aria-label="Browse A to Z">
          <SectionHeading title="Browse A–Z" />
          <AlphabetStrip available={letters} hrefFor={(l) => `/healthhub/conditions?letter=${l}`} />
        </section>

        {/* Categories */}
        {!error && (
          <section aria-label="Browse by category">
            <SectionHeading
              title="Browse by category"
              action={<Link to="/healthhub/conditions" className="text-sm font-semibold text-indigo-600 hover:underline">Explore all conditions →</Link>}
            />
            {categories === null ? (
              <CardGridSkeleton count={6} />
            ) : visibleCategories.length === 0 ? (
              <EmptyState title="No conditions published yet" text="Check back soon. We're adding reviewed health information." />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleCategories.map((c) => <CategoryCard key={c.id} c={c} />)}
              </div>
            )}
          </section>
        )}

        {/* Recently viewed (signed-in only, only when there is history) */}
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
            <ul className="flex flex-wrap gap-2">
              {recent.map((r) => (
                <li key={r.id} className="inline-flex items-center bg-white border border-slate-200 rounded-full pl-4 pr-1 py-1 text-sm">
                  <Clock size={14} className="text-slate-400 mr-2" />
                  <Link to={`/healthhub/condition/${r.slug}`} className="font-semibold text-slate-700 hover:text-indigo-600">{r.name}</Link>
                  <button onClick={() => removeRecent(r.id)} aria-label={`Remove ${r.name} from history`} className="ml-2 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-rose-600">
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Featured */}
        {featured.length > 0 && (
          <section>
            <SectionHeading title="Featured conditions" />
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featured.map((c) => (
                <ConditionCard key={c.id} c={c} saved={ids.has(c.id)} onToggle={toggle} busy={busy === c.id} />
              ))}
            </div>
          </section>
        )}

        {/* Popular: derived from real view counts, so it only appears once there are views */}
        {popular.length > 0 && (
          <section>
            <SectionHeading title="Popular with readers" />
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {popular.slice(0, 4).map((c) => (
                <ConditionCard key={c.id} c={c} saved={ids.has(c.id)} onToggle={toggle} busy={busy === c.id} />
              ))}
            </div>
          </section>
        )}

        <Disclaimer />
      </Container>
    </HealthHubLayout>
  );
}
