import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import { CardGridSkeleton, EmptyState, ErrorState } from "../shared";
import { errorMessage, formatDate, hh } from "../api";
import type { AdminMe, MonitorRun, MonitorStatus, ReviewTask } from "../api";
import AdminShell, { StatusBadge } from "./AdminShell";

const TYPE_LABEL: Record<ReviewTask["task_type"], string> = { source_changed: "Source changed", review_due: "Review due", manual: "Flagged by an editor" };
const TYPE_STYLE: Record<ReviewTask["task_type"], string> = {
  source_changed: "bg-orange-100 text-orange-800", review_due: "bg-amber-100 text-amber-800", manual: "bg-sky-100 text-sky-800",
};
const CHECK_STYLE: Record<string, string> = {
  baseline: "bg-slate-100 text-slate-600", unchanged: "bg-emerald-100 text-emerald-800", changed: "bg-orange-100 text-orange-800", error: "bg-rose-100 text-rose-800",
};
const input = "w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";

function TaskRow({ t, onDone }: { t: ReviewTask; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const resolve = async (resolution: "done" | "dismiss") => {
    setBusy(true);
    try {
      await hh.adminTaskResolve(t.id, resolution, note.trim());
      toast.success(resolution === "done" ? "Marked as reviewed" : "Dismissed");
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="px-5 py-4 space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${TYPE_STYLE[t.task_type]}`}>{TYPE_LABEL[t.task_type]}</span>
        <Link to={`/healthhub/admin/articles/${t.condition_id}`} className="font-semibold text-slate-800 hover:text-indigo-600">{t.condition_name}</Link>
        <StatusBadge status={t.condition_status} />
        <span className="text-xs text-slate-400 ml-auto">opened {formatDate(t.created_at)}</span>
      </div>
      <p className="text-sm text-slate-600">{t.reason}</p>
      {t.details?.url && (
        <a href={t.details.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-indigo-600 hover:underline break-all">{t.details.url}</a>
      )}
      {t.status !== "open" ? (
        <p className="text-xs text-slate-500">
          {t.status === "done" ? "Reviewed" : "Dismissed"} {t.resolved_at ? formatDate(t.resolved_at) : ""}: {t.resolution_note}
        </p>
      ) : !open ? (
        <button onClick={() => setOpen(true)} className="text-sm font-bold text-indigo-600 hover:underline">Resolve…</button>
      ) : (
        <div className="space-y-2 pt-1">
          <label className="block">
            <span className="block text-xs font-bold text-slate-600 mb-1">What did you find? (required, kept in the article’s audit trail)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={input} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy || note.trim().length < 5} onClick={() => resolve("done")} className="text-sm font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
              I reviewed the article
            </button>
            <button disabled={busy || note.trim().length < 5} onClick={() => resolve("dismiss")} className="text-sm font-bold px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              No action needed
            </button>
            <button disabled={busy} onClick={() => setOpen(false)} className="text-sm font-semibold text-slate-500 px-2">Cancel</button>
          </div>
          <p className="text-xs text-slate-500">If the article needs changes, edit it first: edits to a live article are held as a revision until reviewed and published.</p>
        </div>
      )}
    </li>
  );
}

function Tasks() {
  const [filter, setFilter] = useState<"open" | "done" | "dismissed">("open");
  const [data, setData] = useState<{ items: ReviewTask[]; open: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setData(await hh.adminTasks({ status: filter })); } catch (e) { setError(errorMessage(e)); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-slate-900">Review tasks {data && <span className="text-slate-400 font-semibold">({data.open} open)</span>}</h2>
        <div role="tablist" aria-label="Task status" className="flex gap-1 text-sm">
          {(["open", "done", "dismissed"] as const).map((s) => (
            <button key={s} role="tab" aria-selected={filter === s} onClick={() => { setData(null); setFilter(s); }}
              className={`px-3 py-1.5 rounded-lg font-semibold ${filter === s ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
              {s === "done" ? "Reviewed" : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <p className="text-sm text-slate-500 max-w-3xl">
        A task never changes or hides an article. It asks a person to check the article against a changed source or an overdue review date.
      </p>
      {error ? <ErrorState message={error} onRetry={load} /> : !data ? <CardGridSkeleton count={2} /> : data.items.length === 0 ? (
        <EmptyState title={filter === "open" ? "Nothing to review" : "No tasks here"} text={filter === "open" ? "No source changes or overdue reviews need attention right now." : "Tasks appear here after they are resolved."} />
      ) : (
        <ul className="bg-white border border-slate-100 rounded-2xl divide-y divide-slate-100">
          {data.items.map((t) => <TaskRow key={t.id} t={t} onDone={load} />)}
        </ul>
      )}
    </section>
  );
}

function Monitor({ me }: { me: AdminMe }) {
  const [s, setS] = useState<MonitorStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [last, setLast] = useState<MonitorRun | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setS(await hh.adminMonitor()); } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async () => {
    setRunning(true);
    try {
      const r = await hh.adminMonitorRun();
      setLast(r);
      toast.success(r.changed ? `${r.changed} source page(s) changed` : "No source changes found");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRunning(false);
    }
  };

  const flagged = (s?.pages ?? []).filter((p) => p.status === "changed" || p.status === "error");
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-slate-900">Source monitoring</h2>
        {me.can_approve && (
          <button disabled={running} onClick={run} className="text-sm font-bold px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50">
            {running ? "Checking sources…" : "Check sources now"}
          </button>
        )}
      </div>
      <p className="text-sm text-slate-500 max-w-3xl">
        Each page cited by a live article is re-checked and compared with its previous fingerprint. Page text is never stored or copied. Sources marked “denied”
        or inactive in the registry are skipped. A change can be a real update or just a redesign, so always read the page before acting on it.
      </p>
      {error ? <ErrorState message={error} onRetry={load} /> : !s ? <CardGridSkeleton count={2} /> : (
        <>
          <p className="text-xs text-slate-500">
            Automatic checks: {s.scheduler.enabled ? `on, every ${s.scheduler.interval_hours} h` : "off (set HEALTHHUB_MONITOR=on on the server to enable)"}.
            {" "}Last check: {s.last_check_at ? formatDate(s.last_check_at) : "never"}.
          </p>
          {last && (
            <p role="status" className="text-sm rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-slate-700">
              Last run: {last.checked} pages checked, {last.baseline} first-time baselines, {last.unchanged} unchanged, {last.changed} changed, {last.errors} could not be checked; {last.tasks_created} task(s) opened.
            </p>
          )}
          <div className="overflow-x-auto bg-white border border-slate-100 rounded-2xl">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                <tr><th className="px-4 py-2">Source</th><th className="px-4 py-2">Pages</th><th className="px-4 py-2">Last checked</th><th className="px-4 py-2">Changed</th><th className="px-4 py-2">Errors</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {s.sources.map((x) => (
                  <tr key={x.id} className={x.monitored ? "" : "text-slate-400"}>
                    <td className="px-4 py-2 font-semibold">{x.name}{!x.monitored && <span className="ml-2 text-xs font-normal">not monitored</span>}</td>
                    <td className="px-4 py-2">{x.pages}</td>
                    <td className="px-4 py-2">{x.last_checked ? formatDate(x.last_checked) : "never"}</td>
                    <td className="px-4 py-2">{x.changed}</td>
                    <td className="px-4 py-2">{x.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {flagged.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">Pages needing attention</h3>
              <ul className="bg-white border border-slate-100 rounded-2xl divide-y divide-slate-100">
                {flagged.map((p) => (
                  <li key={p.url} className="px-5 py-3 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${CHECK_STYLE[p.status]}`}>{p.status}</span>
                      <span className="text-sm font-semibold text-slate-700">{p.source_name}</span>
                      <span className="text-xs text-slate-400">{p.articles} article{p.articles === 1 ? "" : "s"} · {formatDate(p.checked_at)}</span>
                    </div>
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="block text-xs text-indigo-600 hover:underline break-all">{p.url}</a>
                    {p.error && <p className="text-xs text-rose-700">{p.error}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function AdminUpdates() {
  return (
    <AdminShell
      title="Content updates"
      render={(me) => (
        <div className="space-y-10">
          <Tasks />
          <Monitor me={me} />
        </div>
      )}
    />
  );
}
