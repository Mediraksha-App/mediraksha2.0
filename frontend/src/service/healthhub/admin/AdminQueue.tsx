import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { CardGridSkeleton, ErrorState } from "../shared";
import toast from "react-hot-toast";
import { errorMessage, formatDate, hh } from "../api";
import type { AdminListItem, ReviewQueue } from "../api";
import AdminShell, { StatusBadge } from "./AdminShell";

function AcceptAll({ n, onDone }: { n: number; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!window.confirm(`Record yourself as the reviewer of all ${n} live articles that have no review? They will show as “Editorially reviewed” with your name and today’s date. This is an editorial review, not a clinical one, so only do this if you have checked them.`)) return;
    setBusy(true);
    try {
      const r = await hh.adminAcceptAllReviews();
      toast.success(`${r.accepted} article${r.accepted === 1 ? "" : "s"} accepted`);
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button disabled={busy} onClick={run} className="text-sm font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
      Accept review for all {n} as admin
    </button>
  );
}

function Group({ title, hint, items, action }: { title: string; hint: string; items: AdminListItem[]; action?: React.ReactNode }) {
  if (items.length === 0) return null;
  return (
    <section className="mb-8">
      <h2 className="font-bold text-slate-900">{title} <span className="text-slate-400 font-semibold">({items.length})</span></h2>
      <p className="text-sm text-slate-500 mb-3">{hint}</p>
      {action && <div className="mb-3">{action}</div>}
      <ul className="bg-white border border-slate-100 rounded-2xl divide-y divide-slate-100">
        {items.map((c) => (
          <li key={c.id}>
            <Link to={`/healthhub/admin/articles/${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
              <span className="min-w-0">
                <span className="font-semibold text-slate-800">{c.name}</span>
                <span className="text-xs text-slate-400 ml-2">{c.category_name}</span>
              </span>
              <span className="flex items-center gap-3 shrink-0 text-xs text-slate-400">
                {c.next_review_due_at && c.status === "published" && <span>due {formatDate(c.next_review_due_at)}</span>}
                <StatusBadge status={c.status} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminQueue() {
  const [q, setQ] = useState<ReviewQueue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setQ(await hh.adminQueue()); } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <AdminShell title="Editorial review queue" render={(me) => (
      <>{error ? <ErrorState message={error} onRetry={load} /> : !q ? <CardGridSkeleton count={3} /> : (
        <>
          <div className="flex flex-wrap gap-3 mb-8">
            {(["draft", "pending_review", "approved", "published", "needs_update", "archived"] as const).map((s) => (
              <div key={s} className="bg-white border border-slate-100 rounded-xl px-4 py-2.5">
                <div className="text-xl font-black text-slate-900">{q.counts[s] ?? 0}</div>
                <div className="text-[11px] uppercase tracking-wider font-bold text-slate-400">{s.replace("_", " ")}</div>
              </div>
            ))}
          </div>
          <Group title="Waiting for review" hint="Submitted by editors. A reviewer approves or sends it back with a reason." items={q.pending_review} />
          <Group title="Approved, ready to publish" hint="Publishing runs the licensing and review checks." items={q.awaiting_publish} />
          <Group title="Review overdue" hint="Published articles past their review date. Edit to start a revision; the live text stays unchanged until a revision is approved." items={q.review_overdue} />
          <Group title="Marked as needing an update" hint="Still visible to readers until a reviewed revision replaces them." items={q.needs_update} />
          <Group title="Live but not yet reviewed" hint="These articles are public with an on-page “not yet reviewed” notice. An admin can record a review for them, which replaces the notice with “Editorially reviewed” and the admin’s name." items={q.unreviewed_live}
            action={me.can_approve && q.unreviewed_live.length > 0 ? <AcceptAll n={q.unreviewed_live.length} onDone={load} /> : undefined} />
          <Group title="Drafts" hint="Not visible to readers." items={q.drafts} />
          {Object.values(q).every((v) => !Array.isArray(v) || v.length === 0) && <p className="text-slate-500">Nothing needs attention right now.</p>}
        </>
      )}</>
    )} />
  );
}
