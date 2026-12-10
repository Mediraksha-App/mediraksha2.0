import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { AlertTriangle, BadgeCheck, Bookmark, BookmarkCheck, CalendarClock, ExternalLink, Hourglass, ShieldAlert } from "lucide-react";
import { BackLink, ConditionCard, Container, Disclaimer, ErrorState, HealthHubLayout, SectionHeading, Spinner } from "./shared";
import { errorMessage, formatDate, hh, isLoggedIn, useBookmarks } from "./api";
import type { ConditionDetail, Freshness, RelatedCondition } from "./api";

/* Plain-text content format: blank line = new paragraph, "- " = bullet. Never HTML. */
function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flushList = () => {
    if (list.length) blocks.push(<ul key={`u${blocks.length}`} className="list-disc pl-5 space-y-1.5 marker:text-indigo-400">{list.map((li, i) => <li key={i}>{li}</li>)}</ul>);
    list = [];
  };
  const flushPara = () => {
    if (para.length) blocks.push(<p key={`p${blocks.length}`}>{para.join(" ")}</p>);
    para = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { flushList(); flushPara(); }
    else if (line.startsWith("### ")) { flushList(); flushPara(); blocks.push(<h3 key={`h${blocks.length}`} className="text-base font-bold text-slate-900 pt-2">{line.slice(4).trim()}</h3>); }
    else if (line.startsWith("- ")) { flushPara(); list.push(line.slice(2).trim()); }
    else { flushList(); para.push(line); }
  }
  flushList(); flushPara();
  return <div className="space-y-3 text-slate-700 leading-relaxed">{blocks}</div>;
}

const FRESHNESS: Record<Freshness, { label: string; cls: string }> = {
  recently_reviewed: { label: "Recently reviewed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  review_overdue: { label: "Review overdue", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  update_available: { label: "Update pending", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  not_reviewed: { label: "Awaiting medical review", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

const REVIEW_LABEL: Record<ConditionDetail["review_status"], string> = {
  unreviewed: "Not yet reviewed by a medical professional",
  editorial_reviewed: "Editorially reviewed",
  medically_reviewed: "Medically reviewed",
};

const REL_LABEL: Record<string, string> = {
  related: "Related",
  same_body_system: "Same body system",
  shared_risk_factors: "Shared risk factors",
  commonly_discussed_together: "Often discussed together",
};

export default function HealthHubCondition() {
  const { slug = "" } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const lang = searchParams.get("lang") || undefined;
  const [data, setData] = useState<ConditionDetail | null>(null);
  const [related, setRelated] = useState<RelatedCondition[]>([]);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);
  const [activeId, setActiveId] = useState<string>("");
  const { ids, toggle, busy } = useBookmarks();

  const load = useCallback(async () => {
    setData(null);
    setError(null);
    setRelated([]);
    try {
      const c = await hh.condition(slug, lang);
      setData(c);
      document.title = `${c.name} – HealthHub | MediRaksha`;
      hh.related(slug).then(setRelated).catch(() => setRelated([]));
      if (isLoggedIn()) hh.trackView(slug).catch(() => undefined);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setError({ message: status === 404 ? "This condition isn't available." : errorMessage(err), notFound: status === 404 });
    }
  }, [slug, lang]);

  useEffect(() => { load(); window.scrollTo({ top: 0 }); return () => { document.title = "MediRaksha"; }; }, [load]);

  const toc = useMemo(
    () => (data ? data.sections.map((s) => ({ id: `sec-${s.section_type}`, title: s.title })) : []),
    [data]
  );

  // Scroll-spy for the table of contents
  useEffect(() => {
    if (!toc.length) return;
    const els = toc.map((t) => document.getElementById(t.id)).filter((e): e is HTMLElement => !!e);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [toc]);

  const goTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveId(id);
  };

  if (error) {
    return (
      <HealthHubLayout>
        <Container className="py-16">
          <ErrorState message={error.message} onRetry={error.notFound ? undefined : load} />
          <p className="text-center mt-6"><Link to="/healthhub" className="text-indigo-600 font-semibold hover:underline">Back to HealthHub</Link></p>
        </Container>
      </HealthHubLayout>
    );
  }
  if (!data) return <HealthHubLayout><Spinner label="Loading condition…" /></HealthHubLayout>;

  const fresh = FRESHNESS[data.freshness];
  const saved = ids.has(data.id);
  const aliases = data.aliases.filter((a) => a.toLowerCase() !== data.name.toLowerCase());

  return (
    <HealthHubLayout>
      <Container className="py-8 pb-16">
        <BackLink to={`/healthhub/category/${data.category_slug}`} label={data.category_name} />

        {/* Header */}
        <header className="mt-5 bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="min-w-0">
              <Link to={`/healthhub/category/${data.category_slug}`} className="inline-block text-[11px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded">
                {data.category_name}
              </Link>
              <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight mt-3">{data.name}</h1>
              <p className="text-slate-600 mt-3 text-lg leading-relaxed max-w-3xl">{data.short_description}</p>
              {aliases.length > 0 && (
                <p className="text-sm text-slate-500 mt-3"><span className="font-semibold text-slate-600">Also known as:</span> {aliases.join(", ")}</p>
              )}
            </div>
            <button
              onClick={() => toggle(data.id)}
              disabled={busy === data.id}
              aria-pressed={saved}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition-colors disabled:opacity-60 ${
                saved ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
              }`}
            >
              {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />} {saved ? "Saved" : "Save"}
            </button>
          </div>

          {/* Review and freshness metadata (real data only) */}
          <dl className="mt-6 pt-5 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Review status</dt>
              <dd className={`inline-flex items-center gap-1.5 border rounded-full px-2.5 py-1 text-xs font-bold ${fresh.cls}`}>
                {data.review_status === "unreviewed" ? <Hourglass size={13} /> : <BadgeCheck size={13} />} {fresh.label}
              </dd>
              <dd className="text-xs text-slate-500 mt-1.5">{REVIEW_LABEL[data.review_status]}{data.reviewed_by ? ` by ${data.reviewed_by}` : ""}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Last reviewed</dt>
              <dd className="font-semibold text-slate-700">{formatDate(data.last_reviewed_at) ?? "Not yet reviewed"}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Last updated</dt>
              <dd className="font-semibold text-slate-700">{formatDate(data.updated_at)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Next review due</dt>
              <dd className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
                <CalendarClock size={14} className="text-slate-400" /> {formatDate(data.next_review_due_at) ?? "To be scheduled"}
              </dd>
            </div>
          </dl>
        </header>

        {(data.available_languages?.length ?? 1) > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-500">Language:</span>
            {data.available_languages!.map((l) => (
              <button key={l} onClick={() => setSearchParams(l === "en" ? {} : { lang: l })} aria-pressed={(data.language ?? "en") === l}
                className={`px-3 py-1 rounded-full border font-semibold ${(data.language ?? "en") === l ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        {data.translation_unavailable && (
          <p role="note" className="mt-4 text-sm bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-700">
            A reviewed translation is not available for this article yet, so it is shown in English.
          </p>
        )}
        {data.translation && (
          <p role="note" className="mt-4 text-sm bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-slate-700">
            Translated by {data.translation.translated_by} and reviewed by {data.translation.reviewed_by}. If anything differs from the English article, the English article is the reference.
          </p>
        )}

        {data.review_status === "unreviewed" && (
          <div role="note" className="mt-4 flex gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
            <ShieldAlert size={18} className="shrink-0 mt-0.5" />
            {data.showing_unreviewed_revision ? (
              <p>
                <strong>Yet to be reviewed.</strong> This is an updated version of the article that has not yet been checked by a
                medical professional. It is written for general education and linked to the references below. Please confirm
                anything important with your doctor.
              </p>
            ) : (
              <p>
                <strong>Yet to be reviewed.</strong> This article is awaiting review by a medical professional. It is written for general education and linked to the
                references below. Please confirm anything important with your doctor.
              </p>
            )}
          </div>
        )}

        <div className="mt-8 grid lg:grid-cols-[240px_1fr] gap-8 items-start">
          {/* Table of contents */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <nav aria-label="On this page" className="hidden lg:block bg-white border border-slate-100 rounded-2xl p-4">
              <p className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2 px-2">On this page</p>
              <ul className="space-y-0.5">
                {toc.map((t) => (
                  <li key={t.id}>
                    <a
                      href={`#${t.id}`}
                      onClick={(e) => { e.preventDefault(); goTo(t.id); }}
                      aria-current={activeId === t.id ? "location" : undefined}
                      className={`block px-2 py-1.5 rounded-lg text-sm transition-colors ${
                        activeId === t.id ? "bg-indigo-50 text-indigo-700 font-bold" : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t.title}
                    </a>
                  </li>
                ))}
                {data.references.length > 0 && (
                  <li>
                    <a href="#references" onClick={(e) => { e.preventDefault(); goTo("references"); }} className="block px-2 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-slate-50">
                      References
                    </a>
                  </li>
                )}
              </ul>
            </nav>
            {/* Mobile: horizontally scrollable chips */}
            <nav aria-label="On this page" className="lg:hidden -mx-4 px-4 overflow-x-auto sticky top-20 z-20 bg-slate-50/95 backdrop-blur py-2">
              <ul className="flex gap-2 w-max">
                {toc.map((t) => (
                  <li key={t.id}>
                    <button
                      onClick={() => goTo(t.id)}
                      className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                        activeId === t.id ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {t.title}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Article */}
          <article className="min-w-0 space-y-5">
            {data.sections.map((s) => {
              const urgent = s.section_type === "when_to_seek_care";
              return (
                <section
                  key={s.section_type}
                  id={`sec-${s.section_type}`}
                  aria-labelledby={`h-${s.section_type}`}
                  className={`scroll-mt-28 rounded-2xl border p-6 md:p-7 ${urgent ? "bg-rose-50/60 border-rose-100" : "bg-white border-slate-100"}`}
                >
                  <h2 id={`h-${s.section_type}`} className={`text-xl font-black tracking-tight mb-3 flex items-center gap-2 ${urgent ? "text-rose-800" : "text-slate-900"}`}>
                    {urgent && <AlertTriangle size={20} />} {s.title}
                  </h2>
                  <RichText text={s.content} />
                </section>
              );
            })}

            {/* References */}
            {data.references.length > 0 && (
              <section id="references" aria-labelledby="h-references" className="scroll-mt-28 bg-white border border-slate-100 rounded-2xl p-6 md:p-7">
                <h2 id="h-references" className="text-xl font-black text-slate-900 tracking-tight mb-1">References and further reading</h2>
                <p className="text-sm text-slate-500 mb-4">
                  MediRaksha's text is independently written. These independent sources were consulted and are linked for further reading.
                  MediRaksha is not affiliated with them.
                </p>
                <ol className="space-y-3 list-decimal pl-5 marker:text-slate-400 marker:font-bold">
                  {data.references.map((r) => (
                    <li key={r.id} className="text-sm">
                      <a href={r.reference_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1">
                        {r.reference_title} <ExternalLink size={13} />
                      </a>
                      <div className="text-slate-500 mt-0.5">
                        {r.source_name && <span>{r.source_name}</span>}
                        {r.publication_date && <span> · Published {formatDate(r.publication_date)}</span>}
                        {r.access_date && <span> · Accessed {formatDate(r.access_date)}</span>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <Disclaimer />
          </article>
        </div>

        {/* Related */}
        {related.length > 0 && (
          <section className="mt-14" aria-label="Related conditions">
            <SectionHeading title="Related conditions" />
            <p className="text-sm text-slate-500 -mt-2 mb-4">
              Conditions that are medically related or often discussed together. Being related does not mean one causes the other.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {related.map((r) => (
                <div key={r.id}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5 pl-1">{REL_LABEL[r.relationship_type] ?? "Related"}</p>
                  <ConditionCard c={r} saved={ids.has(r.id)} onToggle={toggle} busy={busy === r.id} />
                </div>
              ))}
            </div>
          </section>
        )}
      </Container>
    </HealthHubLayout>
  );
}
