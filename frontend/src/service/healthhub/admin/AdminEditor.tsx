import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";
import { ErrorState, Spinner } from "../shared";
import { errorDetails, errorMessage, formatDate, hh } from "../api";
import type { AdminCondition, AdminFields, AdminListItem, AdminMe, AdminReference, AdminRelated, Category, Source, VersionRow } from "../api";
import AdminShell, { StatusBadge, statusLabel } from "./AdminShell";

const SECTIONS: [string, string][] = [
  ["overview", "Overview"], ["symptoms", "Symptoms"], ["causes", "Causes"], ["risk_factors", "Risk factors"], ["types", "Types"],
  ["diagnosis", "Diagnosis"], ["treatment", "Treatment"], ["complications", "Complications"], ["prevention", "Prevention"],
  ["when_to_seek_care", "When to seek medical attention"],
];
const ORIGINS = [["original", "Original MediRaksha content"], ["external_link", "Externally linked"], ["licensed_adapted", "Licensed adapted"], ["permission_based", "Permission-based"]];
const LEGAL = [["not_required", "Not required"], ["pending", "Pending legal review"], ["verified", "Verified by legal review"]];
const REVIEW = [["unreviewed", "Not reviewed"], ["editorial_reviewed", "Editorially reviewed"], ["medically_reviewed", "Medically reviewed"]];
const REF_LICENCE = [["unknown", "Unknown (blocks publishing)"], ["link_only", "Link only"], ["licensed", "Licensed"], ["permission_granted", "Permission granted"]];
const REL_TYPES = [["related", "Related"], ["same_body_system", "Same body system"], ["shared_risk_factors", "Shared risk factors"], ["commonly_discussed_together", "Commonly discussed together"]];

interface Form {
  name: string; slug: string; short_description: string; category_id: number; featured: boolean;
  content_origin: string; legal_status: string; review_status: string; reviewed_by: string; last_reviewed_at: string;
  sections: Record<string, string>; aliases: string; references: AdminReference[]; related: AdminRelated[];
}

const day = (v?: string | null) => (v ? String(v).slice(0, 10) : "");

/** What the editor shows: the live article overlaid with any pending revision. */
const toForm = (c: AdminCondition): Form => {
  const e = { ...c, ...(c.pending_revision?.payload ?? {}) } as AdminCondition;
  return {
    name: e.name, slug: e.slug, short_description: e.short_description, category_id: e.category_id, featured: !!e.featured,
    content_origin: e.content_origin, legal_status: e.legal_status, review_status: e.review_status,
    reviewed_by: e.reviewed_by ?? "", last_reviewed_at: day(e.last_reviewed_at),
    sections: Object.fromEntries((e.sections ?? []).map((s) => [s.section_type, s.content])),
    aliases: (e.aliases ?? []).join("\n"),
    references: (e.references ?? []).map((r) => ({
      source_id: r.source_id ?? null, reference_title: r.reference_title, reference_url: r.reference_url,
      publication_date: day(r.publication_date), access_date: day(r.access_date),
      attribution_text: r.attribution_text ?? "", licence_status: r.licence_status || "unknown",
    })),
    related: (e.related ?? []).map((r) => ({ condition_id: r.condition_id, name: r.name, relationship_type: r.relationship_type, review_status: r.review_status })),
  };
};

const blankForm = (categoryId: number): Form => ({
  name: "", slug: "", short_description: "", category_id: categoryId, featured: false, content_origin: "original", legal_status: "not_required",
  review_status: "unreviewed", reviewed_by: "", last_reviewed_at: "", sections: {}, aliases: "", references: [], related: [],
});

const toSections = (m: Record<string, string>) => SECTIONS.filter(([k]) => (m[k] ?? "").trim()).map(([k]) => ({ section_type: k, content: m[k].trim() }));
const toAliases = (t: string) => [...new Set(t.split("\n").map((x) => x.trim()).filter(Boolean))];
const cleanRefs = (rs: AdminReference[]) =>
  rs.filter((r) => r.reference_title.trim() || r.reference_url.trim()).map((r) => ({
    source_id: r.source_id, reference_title: r.reference_title.trim(), reference_url: r.reference_url.trim(),
    publication_date: r.publication_date || null, access_date: r.access_date || null,
    attribution_text: (r.attribution_text || "").trim() || null, licence_status: r.licence_status,
  }));
const cleanRelated = (rs: AdminRelated[]) => rs.map((r) => ({ condition_id: r.condition_id, relationship_type: r.relationship_type, review_status: r.review_status }));

const snapshotOf = (f: Form): Record<string, unknown> => ({
  name: f.name.trim(), short_description: f.short_description.trim(), category_id: f.category_id, featured: f.featured,
  content_origin: f.content_origin, legal_status: f.legal_status, review_status: f.review_status,
  reviewed_by: f.reviewed_by.trim() || null, last_reviewed_at: f.last_reviewed_at || null,
  sections: toSections(f.sections), aliases: toAliases(f.aliases), references: cleanRefs(f.references), related: cleanRelated(f.related),
});

/** API payload. Updates send only changed fields so a stale review never carries into a revision. */
const buildPayload = (f: Form, base: Form | null): Partial<AdminFields> => {
  const full = snapshotOf(f);
  if (!base) {
    if (f.slug.trim()) full.slug = f.slug.trim();
    return full as Partial<AdminFields>;
  }
  const prev = snapshotOf(base);
  return Object.fromEntries(Object.entries(full).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(prev[k]))) as Partial<AdminFields>;
};

const input = "w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block">
    <span className="block text-xs font-bold text-slate-600 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
  </label>
);
const Card = ({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) => (
  <section className="bg-white border border-slate-100 rounded-2xl p-6 space-y-4">
    <div>
      <h2 className="font-bold text-slate-900">{title}</h2>
      {hint && <p className="text-sm text-slate-500 mt-0.5">{hint}</p>}
    </div>
    {children}
  </section>
);

function Editor({ me }: { me: AdminMe }) {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const navigate = useNavigate();
  const [cond, setCond] = useState<AdminCondition | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [base, setBase] = useState<Form | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [summary, setSummary] = useState("");
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [relSearch, setRelSearch] = useState("");
  const [relResults, setRelResults] = useState<AdminListItem[]>([]);

  const adopt = useCallback((c: AdminCondition) => {
    const f = toForm(c);
    setCond(c); setForm(f); setBase(f); setSummary("");
  }, []);
  const refreshVersions = useCallback((cid: number) => { hh.adminVersions(cid).then(setVersions).catch(() => setVersions([])); }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [cats, srcs] = await Promise.all([hh.categories(), hh.adminSources()]);
      setCategories(cats); setSources(srcs);
      if (isNew) { setForm(blankForm(cats[0]?.id ?? 1)); setBase(null); return; }
      const c = await hh.adminGet(id!);
      // Related items held only in a revision need their names looked up.
      const rel = c.pending_revision?.payload.related;
      if (rel && rel.some((r) => !r.name)) {
        const names = await hh.adminList({ ids: rel.map((r) => r.condition_id), limit: 50 });
        const map = new Map(names.items.map((n) => [n.id, n.name]));
        c.pending_revision!.payload.related = rel.map((r) => ({ ...r, name: r.name ?? map.get(r.condition_id) }));
      }
      adopt(c);
      refreshVersions(c.id);
    } catch (e) { setError(errorMessage(e)); }
  }, [id, isNew, adopt, refreshVersions]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = relSearch.trim();
    if (t.length < 2) return;
    const h = setTimeout(() => {
      hh.adminList({ q: t, limit: 8 }).then((r) => setRelResults(r.items.filter((x) => x.id !== cond?.id))).catch(() => setRelResults([]));
    }, 300);
    return () => clearTimeout(h);
  }, [relSearch, cond?.id]);

  const dirty = useMemo(() => !!form && (isNew || Object.keys(buildPayload(form, base)).length > 0), [form, base, isNew]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const setRef = (i: number, patch: Partial<AdminReference>) => setForm((f) => (f ? { ...f, references: f.references.map((x, j) => (j === i ? { ...x, ...patch } : x)) } : f));
  const setRel = (i: number, patch: Partial<AdminRelated>) => setForm((f) => (f ? { ...f, related: f.related.map((x, j) => (j === i ? { ...x, ...patch } : x)) } : f));

  const guard = async (fn: () => Promise<void>) => {
    setBusy(true); setProblems([]);
    try { await fn(); } catch (e) { toast.error(errorMessage(e)); setProblems(errorDetails(e)); } finally { setBusy(false); }
  };

  const save = () => guard(async () => {
    if (!form) return;
    if (isNew) {
      const c = await hh.adminCreate({ ...buildPayload(form, null), change_summary: summary || undefined });
      toast.success("Draft created");
      navigate(`/healthhub/admin/articles/${c.id}`, { replace: true });
      return;
    }
    const payload = buildPayload(form, base);
    if (!Object.keys(payload).length) { toast("No changes to save"); return; }
    const c = await hh.adminUpdate(cond!.id, { ...payload, change_summary: summary || undefined });
    adopt(c); refreshVersions(c.id);
    toast.success(["published", "needs_update"].includes(c.status) ? "Saved as a revision. The live article is unchanged." : "Saved");
  });

  const act = (action: string, withNote?: string) => guard(async () => {
    const c = await hh.adminAction(cond!.id, action, withNote);
    adopt(c); refreshVersions(c.id); setRejecting(false); setNote("");
    toast.success("Done");
  });

  const discard = () => guard(async () => {
    if (!window.confirm("Discard the pending revision? The live article stays as it is.")) return;
    adopt(await hh.adminDiscardRevision(cond!.id)); refreshVersions(cond!.id);
    toast.success("Revision discarded");
  });

  const accept = () => guard(async () => {
    if (!window.confirm("Record yourself as the reviewer of this live article? It will show as “Editorially reviewed” with your name and today’s date. This is an editorial review, not a clinical one.")) return;
    adopt(await hh.adminAcceptReview(cond!.id)); refreshVersions(cond!.id);
    toast.success("Review accepted");
  });

  const rollback = (v: VersionRow) => guard(async () => {
    if (dirty) { toast.error("Save or discard your edits first."); return; }
    const reason = window.prompt(`Restore the content of version ${v.version_number}? It is saved as a new change and must be reviewed again before it is live.

Reason (required):`);
    if (reason === null) return;
    if (reason.trim().length < 5) { toast.error("Please give a reason of at least 5 characters."); return; }
    adopt(await hh.adminRollback(cond!.id, v.id, reason.trim())); refreshVersions(cond!.id);
    toast.success(live ? "Restored as a pending revision. The live article is unchanged." : "Restored");
  });

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!form) return <Spinner />;

  const live = !!cond && ["published", "needs_update"].includes(cond.status);
  const rev = cond?.pending_revision ?? null;
  const wf = live ? rev?.status ?? null : cond?.status ?? "draft";
  const unsaved = dirty && !isNew;
  const btn = "text-sm font-bold px-4 py-2 rounded-xl disabled:opacity-50";
  const primary = `${btn} bg-indigo-600 text-white hover:bg-indigo-700`;
  const ghost = `${btn} border border-slate-200 text-slate-700 hover:bg-slate-50`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link to="/healthhub/admin/articles" className="text-sm font-semibold text-slate-500 hover:text-indigo-600">← All articles</Link>
        {cond && <StatusBadge status={cond.status} />}
        {cond && <span className="text-xs text-slate-400">v{cond.content_version} · updated {formatDate(cond.updated_at)}</span>}
        {cond?.status === "published" && (
          <Link to={`/healthhub/condition/${cond.slug}`} className="text-sm font-semibold text-indigo-600 hover:underline ml-auto">View live page</Link>
        )}
      </div>

      {live && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          This article is live. Your edits are saved as a <strong>revision</strong>; readers keep seeing the current text until the revision is approved and published.
          {rev && <> Pending revision: <strong>{statusLabel(rev.status)}</strong>.</>}
        </div>
      )}

      {cond && (
        <Card title="Workflow" hint="Draft, then pending review, then approved, then published. An admin approving it records them as the reviewer, with today’s date.">
          <div className="flex flex-wrap items-center gap-2">
            {wf === "draft" && <button disabled={busy || unsaved} onClick={() => act("submit-review")} className={primary}>Submit for review</button>}
            {wf === "pending_review" && me.can_approve && <button disabled={busy || unsaved} onClick={() => act("approve")} className={primary}>Approve</button>}
            {wf === "approved" && me.can_approve && <button disabled={busy || unsaved} onClick={() => act("publish")} className={primary}>Publish</button>}
            {(wf === "pending_review" || wf === "approved") && <button disabled={busy} onClick={() => setRejecting((v) => !v)} className={ghost}>Send back…</button>}
            {(wf === "pending_review" || wf === "approved") && !me.can_approve && <span className="text-sm text-slate-500">Waiting for an approver.</span>}
            {me.can_approve && live && !rev && cond.review_status === "unreviewed" && (
              <button disabled={busy} onClick={accept} className={primary}>Accept review as admin</button>
            )}
            {rev && <button disabled={busy} onClick={discard} className={ghost}>Discard revision</button>}
            {cond.status === "published" && !rev && <button disabled={busy} onClick={() => act("needs-update")} className={ghost}>Mark as needs update</button>}
            {live && !rev && (
              <button disabled={busy} onClick={() => { if (window.confirm("Archive this article? It will disappear from HealthHub.")) act("archive"); }} className={ghost}>Archive</button>
            )}
            {cond.status === "archived" && <button disabled={busy} onClick={() => act("return-to-draft")} className={ghost}>Return to draft</button>}
          </div>
          {unsaved && <p className="text-xs text-amber-700">Save your changes before moving the article through the workflow.</p>}
          {rejecting && (
            <div className="space-y-2">
              <Field label="Reason (required, kept in the article history)">
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={input} />
              </Field>
              <button disabled={busy || note.trim().length < 5} onClick={() => act("reject", note.trim())} className={primary}>Send back to draft</button>
            </div>
          )}
          {problems.length > 0 && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <p className="font-bold mb-1">This can't be done yet:</p>
              <ul className="list-disc ml-5 space-y-0.5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
        </Card>
      )}

      <Card title="Basics">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Name"><input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={200} className={input} /></Field>
          <Field label="Category">
            <select value={form.category_id} onChange={(e) => set("category_id", Number(e.target.value))} className={input}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          {isNew && (
            <Field label="URL slug (optional)" hint="Lowercase letters, numbers and hyphens. Generated from the name if empty.">
              <input value={form.slug} onChange={(e) => set("slug", e.target.value)} className={input} />
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 self-end pb-2">
            <input type="checkbox" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured on the HealthHub home page
          </label>
        </div>
        <Field label="Short description (10 to 500 characters)">
          <textarea value={form.short_description} onChange={(e) => set("short_description", e.target.value)} rows={2} maxLength={500} className={input} />
        </Field>
        <Field label="Also known as (one per line)" hint="Common names and medical terms used by search, for example “high blood sugar”.">
          <textarea value={form.aliases} onChange={(e) => set("aliases", e.target.value)} rows={3} className={input} />
        </Field>
      </Card>

      <Card title="Article sections" hint="Plain text only. Leave a section empty to hide it. A blank line starts a new paragraph; start a line with “- ” for a bullet. Write in your own words: do not paste text from other websites.">
        {SECTIONS.map(([k, label]) => (
          <Field key={k} label={label}>
            <textarea value={form.sections[k] ?? ""} onChange={(e) => set("sections", { ...form.sections, [k]: e.target.value })} rows={k === "overview" ? 5 : 4} maxLength={20000} className={input} />
          </Field>
        ))}
      </Card>

      <Card title="Sources and references" hint="Every article needs at least one reference with a known licence status. “Link only” sends readers to the original; nothing is copied.">
        {form.references.map((r, i) => (
          <div key={i} className="border border-slate-100 rounded-xl p-4 space-y-3">
            <div className="grid md:grid-cols-2 gap-3">
              <Field label="Title"><input value={r.reference_title} onChange={(e) => setRef(i, { reference_title: e.target.value })} className={input} /></Field>
              <Field label="URL (https://…)"><input value={r.reference_url} onChange={(e) => setRef(i, { reference_url: e.target.value })} className={input} /></Field>
              <Field label="Source organisation">
                <select value={r.source_id ?? ""} onChange={(e) => setRef(i, { source_id: e.target.value ? Number(e.target.value) : null })} className={input}>
                  <option value="">Other / none</option>
                  {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label="Licence status">
                <select value={r.licence_status} onChange={(e) => setRef(i, { licence_status: e.target.value })} className={input}>
                  {REF_LICENCE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Publication date"><input type="date" value={day(r.publication_date)} onChange={(e) => setRef(i, { publication_date: e.target.value })} className={input} /></Field>
              <Field label="Date you checked it"><input type="date" value={day(r.access_date)} onChange={(e) => setRef(i, { access_date: e.target.value })} className={input} /></Field>
            </div>
            <Field label="Attribution text (if the licence requires it)">
              <input value={r.attribution_text ?? ""} onChange={(e) => setRef(i, { attribution_text: e.target.value })} className={input} />
            </Field>
            <button onClick={() => set("references", form.references.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline">
              <Trash2 size={13} /> Remove reference
            </button>
          </div>
        ))}
        <button onClick={() => set("references", [...form.references, { source_id: null, reference_title: "", reference_url: "", licence_status: "link_only" }])} className={`${ghost} inline-flex items-center gap-1.5`}>
          <Plus size={15} /> Add reference
        </button>
      </Card>

      <Card title="Related conditions" hint="Curated links only. A relationship never means one condition causes another. Only “approved” links are shown to readers.">
        {form.related.map((r, i) => (
          <div key={r.condition_id} className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-slate-800 min-w-40">{r.name ?? `#${r.condition_id}`}</span>
            <select aria-label="Relationship type" value={r.relationship_type} onChange={(e) => setRel(i, { relationship_type: e.target.value })} className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-sm">
              {REL_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select aria-label="Review status" value={r.review_status} onChange={(e) => setRel(i, { review_status: e.target.value })} className="bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-sm">
              <option value="pending">Pending (hidden)</option>
              <option value="approved">Approved (shown)</option>
              <option value="rejected">Rejected</option>
            </select>
            <button aria-label={`Remove ${r.name ?? r.condition_id}`} onClick={() => set("related", form.related.filter((_, j) => j !== i))} className="text-rose-600"><Trash2 size={15} /></button>
          </div>
        ))}
        <div className="relative max-w-sm">
          <input aria-label="Search conditions to relate" placeholder="Search a condition to add…" value={relSearch}
            onChange={(e) => { setRelSearch(e.target.value); if (e.target.value.trim().length < 2) setRelResults([]); }} className={input} />
          {relResults.length > 0 && relSearch.trim().length >= 2 && (
            <ul className="absolute z-10 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-auto">
              {relResults.filter((x) => !form.related.some((r) => r.condition_id === x.id)).map((x) => (
                <li key={x.id}>
                  <button className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50"
                    onClick={() => { set("related", [...form.related, { condition_id: x.id, name: x.name, relationship_type: "related", review_status: "approved" }]); setRelSearch(""); setRelResults([]); }}>
                    {x.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card title="Review and licensing" hint="Publishing needs a review status other than “not reviewed”, a named reviewer and a review date. Licensed or permission-based content also needs legal verification.">
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Content origin">
            <select value={form.content_origin} onChange={(e) => set("content_origin", e.target.value)} className={input}>{ORIGINS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          <Field label="Legal verification">
            <select value={form.legal_status} onChange={(e) => set("legal_status", e.target.value)} className={input}>{LEGAL.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          <Field label="Review status">
            <select value={form.review_status} onChange={(e) => set("review_status", e.target.value)} className={input}>{REVIEW.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </Field>
          <Field label="Reviewed by (name and credentials)">
            <input value={form.reviewed_by} onChange={(e) => set("reviewed_by", e.target.value)} maxLength={160} className={input} />
          </Field>
          <Field label="Date of review" hint={live ? "For a revision, set the reviewer and date again to confirm the new text was reviewed." : undefined}>
            <input type="date" value={form.last_reviewed_at} onChange={(e) => set("last_reviewed_at", e.target.value)} className={input} />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 md:mx-0 bg-white/95 backdrop-blur border-t md:border md:rounded-2xl border-slate-200 px-4 py-3 flex flex-wrap items-center gap-3">
        <input aria-label="Change summary" placeholder="What did you change? (kept in history)" value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={500} className={`${input} flex-1 min-w-56`} />
        <button disabled={busy || !dirty} onClick={save} className={primary}>{isNew ? "Create draft" : live ? "Save revision" : "Save changes"}</button>
      </div>

      {!isNew && (
        <Card title="Article history" hint="Every save and status change is recorded. Entries marked “revision” were never live. Restoring creates a new change that must be reviewed again; nothing is deleted.">
          {versions.length === 0 ? <p className="text-sm text-slate-500">No history yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {versions.map((v) => (
                <li key={v.id} className="py-2.5 flex flex-wrap items-baseline gap-x-3 text-sm">
                  <span className="font-semibold text-slate-800">v{v.version_number}</span>
                  <span className="text-xs uppercase tracking-wider font-bold text-slate-400">{v.approval_status.replace(/_/g, " ")}</span>
                  <span className="text-slate-600 flex-1 min-w-48">{v.change_summary}</span>
                  <span className="text-xs text-slate-400">
                    {formatDate(v.created_at)}{v.editor_id ? ` · editor #${v.editor_id}` : ""}{v.reviewer_id ? ` · reviewer #${v.reviewer_id}` : ""}
                  </span>
                  {me.can_approve && v.status !== "revision" && v.id !== versions.find((x) => x.status !== "revision")?.id && (
                    <button disabled={busy} onClick={() => rollback(v)} className="text-xs font-bold text-indigo-600 hover:underline disabled:opacity-50">Restore this version</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

export default function AdminEditor() {
  const { id } = useParams<{ id: string }>();
  return <AdminShell title={id === "new" ? "New article" : "Edit article"} render={(me) => <Editor key={id} me={me} />} />;
}
