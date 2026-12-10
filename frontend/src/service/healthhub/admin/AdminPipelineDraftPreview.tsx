import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { BackLink, EmptyState, ErrorState, Spinner } from "../shared";
import { errorMessage, formatDate, hh } from "../api";
import type { PipelineDraftPreview } from "../api";
import AdminShell, { StatusBadge } from "./AdminShell";

const httpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};

export default function AdminPipelineDraftPreview() {
  const { slug = "" } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ slug: string; draft: PipelineDraftPreview | null; error: string | null } | null>(null);

  useEffect(() => {
    let active = true;
    hh.adminPipelineDraftPreview(slug)
      .then((draft) => { if (active) setResult({ slug, draft, error: null }); })
      .catch((e: unknown) => { if (active) setResult({ slug, draft: null, error: errorMessage(e) }); });
    return () => { active = false; };
  }, [slug, attempt]);

  const current = result?.slug === slug ? result : null;
  const draft = current?.draft ?? null;
  const error = current?.error ?? null;
  const loading = current === null;
  const retryLoad = () => {
    setResult(null);
    setAttempt((value) => value + 1);
  };

  return (
    <AdminShell title={draft?.name ?? "Clinical review preview"}>
      <BackLink to="/healthhub/admin/pipeline-drafts" label="All clinical previews" />
      <aside role="note" className="my-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Awaiting clinical approval — not approved for patients.</strong>
        {" "}This read-only preview does not approve or publish this article.
      </aside>
      {loading ? <Spinner label="Loading draft preview…" /> : error ? <ErrorState message={error} onRetry={retryLoad} /> : !draft ? (
        <EmptyState title="Preview unavailable" text="This article is no longer awaiting clinical approval, or it could not be found." />
      ) : (
        <article className="space-y-5">
          {draft.publication_status === "published" && (
            <aside role="note" className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              An existing published version remains live. This page shows the separate pending pipeline revision only.
            </aside>
          )}
          <header className="rounded-2xl border border-slate-100 bg-white p-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={draft.publication_status} />
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
                {draft.draft_type === "pending_revision" ? "Pending revision preview" : "Draft preview"}
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-500">{draft.category_name} · {draft.review_status?.replace(/_/g, " ") || "unreviewed"}</p>
            <p className="mt-3 text-slate-700">{draft.article.short_description}</p>
            <dl className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-3">
              <div><dt className="font-semibold">Pipeline status</dt><dd>{draft.pipeline_status.replace(/_/g, " ")}</dd></div>
              <div><dt className="font-semibold">Pipeline score</dt><dd>{draft.quality_score ?? "Not recorded"}</dd></div>
              <div><dt className="font-semibold">Last updated</dt><dd>{formatDate(draft.updated_at)}</dd></div>
            </dl>
            {draft.seo_title && <p className="mt-4 text-xs text-slate-500"><strong>SEO title:</strong> {draft.seo_title}</p>}
            {draft.meta_description && <p className="mt-1 text-xs text-slate-500"><strong>Meta description:</strong> {draft.meta_description}</p>}
          </header>

          {draft.article.aliases.length > 0 && (
            <section className="rounded-2xl border border-slate-100 bg-white p-5">
              <h2 className="font-bold text-slate-900">Also known as</h2>
              <p className="mt-2 text-sm text-slate-600">{draft.article.aliases.join(", ")}</p>
            </section>
          )}

          <div className="space-y-4">
            {draft.article.sections.map((section) => (
              <section key={section.section_type} className="rounded-2xl border border-slate-100 bg-white p-5">
                <h2 className="text-lg font-bold text-slate-900">{section.title || section.section_type.replace(/_/g, " ")}</h2>
                <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">{section.content}</div>
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-100 bg-white p-5">
            <h2 className="font-bold text-slate-900">References</h2>
            {draft.article.references.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No references were recorded.</p>
            ) : (
              <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm text-slate-700">
                {draft.article.references.map((reference, index) => {
                  const url = httpUrl(reference.reference_url);
                  return (
                    <li key={`${reference.reference_url}-${index}`}>
                      <span className="font-semibold">{reference.reference_title}</span>
                      {reference.attribution_text && <span className="block text-slate-500">{reference.attribution_text}</span>}
                      {url && <a className="mt-1 block break-all text-indigo-600 hover:underline" href={url} target="_blank" rel="noreferrer">{reference.reference_url}</a>}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <Link to="/healthhub/admin/pipeline-drafts" className="inline-block text-sm font-semibold text-indigo-600 hover:underline">
            Back to clinical previews
          </Link>
        </article>
      )}
    </AdminShell>
  );
}
