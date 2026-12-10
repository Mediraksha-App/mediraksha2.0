import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import { EmptyState, ErrorState, PaginationBar, Spinner } from "../shared";
import { errorMessage, formatDate, hh } from "../api";
import type { AdminMe, AutomationStatus, CatalogTopic } from "../api";
import AdminShell from "./AdminShell";

const STATUS_STYLE: Record<string, string> = {
  new: "bg-indigo-100 text-indigo-800", linked: "bg-emerald-100 text-emerald-800", drafted: "bg-sky-100 text-sky-800",
  ignored: "bg-slate-200 text-slate-600", removed: "bg-rose-100 text-rose-800",
};
const SRC: Record<string, string> = { nhs: "NHS", medlineplus: "MedlinePlus", who: "WHO" };
const input = "bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";

const Flag = ({ on, label, hint }: { on: boolean; label: string; hint: string }) => (
  <div className="flex items-start gap-2">
    <span className={`mt-1 inline-block w-2.5 h-2.5 rounded-full ${on ? "bg-emerald-500" : "bg-slate-300"}`} aria-hidden />
    <div><div className="text-sm font-semibold text-slate-800">{label}: {on ? "on" : "off"}</div><div className="text-xs text-slate-500">{hint}</div></div>
  </div>
);

function StatusPanel({ me, status, reload }: { me: AdminMe; status: AutomationStatus; reload: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try { await fn(); toast.success(done); reload(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); }
  };
  const c = status.config; const by = status.catalog.by_source;
  const total = (s: string) => Object.values(by).reduce((n, o) => n + (o[s] ?? 0), 0);
  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Flag on={c.monitor} label="Scheduled runs" hint={`Every ${c.interval_hours} h when HEALTHHUB_MONITOR=on`} />
        <Flag on={c.discovery} label="Discovery" hint="Finds new conditions (HEALTHHUB_DISCOVERY)" />
        <Flag on={c.drafting && c.ai_key_present} label="Auto-drafting" hint={c.ai_key_present ? `HEALTHHUB_DRAFT, using ${c.ai_provider}` : "Needs GEMINI_API_KEY on the server"} />
        <Flag on={c.auto_publish} label="Auto-publish" hint={c.auto_publish ? "New drafts go live unreviewed" : "Drafts wait for an editor (recommended)"} />
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-slate-600">
        <div><dt className="inline font-semibold text-slate-800">{total("linked")}</dt> <dd className="inline">topics already covered</dd></div>
        <div><dt className="inline font-semibold text-slate-800">{total("new")}</dt> <dd className="inline">waiting to be drafted</dd></div>
        <div><dt className="inline font-semibold text-slate-800">{total("drafted")}</dt> <dd className="inline">drafted automatically</dd></div>
        <div><dt className="inline font-semibold text-slate-800">{total("ignored")}</dt> <dd className="inline">ignored</dd></div>
        <div>Last synced: {status.catalog.last_synced_at ? formatDate(status.catalog.last_synced_at) : "never"}</div>
      </dl>
      {me.can_approve ? (
        <div className="flex flex-wrap gap-2">
          <button disabled={!!busy} onClick={() => run("sync", async () => { const r = await hh.adminCatalogSync(); toast(`${r.new_topics} new topics, ${r.linked} linked`); }, "Topic list refreshed")}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">{busy === "sync" ? "Refreshing…" : "Refresh topic list now"}</button>
          <button disabled={!!busy} onClick={() => run("all", () => hh.adminAutomationRun(), "Full run finished")}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">{busy === "all" ? "Running… (can take minutes)" : "Run everything now"}</button>
        </div>
      ) : <p className="text-xs text-slate-500">Only approvers can start runs.</p>}
    </section>
  );
}

function Row({ t, me, onChange }: { t: CatalogTopic; me: AdminMe; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); toast.success(done); onChange(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const canAct = t.status === "new" || t.status === "ignored";
  return (
    <li className="px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${STATUS_STYLE[t.status]}`}>{t.status}</span>
      <a href={t.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-800 hover:text-indigo-600">{t.title}</a>
      <span className="text-xs text-slate-400">{SRC[t.source_key]}</span>
      {t.condition_id && <Link to={`/healthhub/admin/articles/${t.condition_id}`} className="text-xs text-indigo-600 hover:underline">{t.condition_name}</Link>}
      {t.skip_reason && <span className="text-xs text-slate-500">{t.skip_reason}</span>}
      {t.draft_error && <span className="text-xs text-rose-600">Last attempt failed ({t.draft_attempts}): {t.draft_error}</span>}
      {canAct && (
        <span className="ml-auto flex gap-2">
          {t.status === "new" && me.can_approve && <button disabled={busy} onClick={() => act(() => hh.adminCatalogDraft(t.id), "Draft created. Find it in the review queue")} className="text-xs font-semibold px-3 py-1 rounded-md bg-indigo-600 text-white disabled:opacity-50">{busy ? "Drafting…" : "Draft now"}</button>}
          {t.status === "new" && <button disabled={busy} onClick={() => { const r = window.prompt("Why skip this topic?", "Not a condition we cover"); if (r) act(() => hh.adminCatalogSet(t.id, "ignore", r), "Ignored"); }} className="text-xs font-semibold px-3 py-1 rounded-md border border-slate-300 text-slate-600 disabled:opacity-50">Ignore</button>}
          {t.status === "ignored" && <button disabled={busy} onClick={() => act(() => hh.adminCatalogSet(t.id, "restore"), "Restored")} className="text-xs font-semibold px-3 py-1 rounded-md border border-slate-300 text-slate-600 disabled:opacity-50">Restore</button>}
        </span>
      )}
    </li>
  );
}

function Catalog({ me, refreshKey, onChange }: { me: AdminMe; refreshKey: number; onChange: () => void }) {
  const [status, setStatus] = useState("new"); const [source, setSource] = useState(""); const [q, setQ] = useState(""); const [page, setPage] = useState(1);
  const [data, setData] = useState<Awaited<ReturnType<typeof hh.adminCatalog>> | null>(null); const [err, setErr] = useState(false);
  const load = useCallback(() => {
    setErr(false);
    hh.adminCatalog({ status, source: source || undefined, q: q.trim() || undefined, page }).then(setData).catch(() => setErr(true));
  }, [status, source, q, page]);
  useEffect(() => { load(); }, [load, refreshKey]);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Status" className={input} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          {["new", "linked", "drafted", "ignored", "removed", "all"].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Source" className={input} value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }}>
          <option value="">All sources</option><option value="nhs">NHS</option><option value="medlineplus">MedlinePlus</option><option value="who">WHO</option>
        </select>
        <input aria-label="Search topics" className={`${input} flex-1 min-w-48`} placeholder="Search topics" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </div>
      {err ? <ErrorState message="Could not load topics." onRetry={load} /> : !data ? <Spinner /> : data.items.length === 0 ? <EmptyState title="No topics" text="Nothing matches these filters." /> : (
        <>
          <ul className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {data.items.map((t) => <Row key={t.id} t={t} me={me} onChange={() => { load(); onChange(); }} />)}
          </ul>
          <PaginationBar p={data.pagination} onPage={setPage} />
        </>
      )}
    </section>
  );
}

function Body({ me }: { me: AdminMe }) {
  const [status, setStatus] = useState<AutomationStatus | null>(null); const [err, setErr] = useState(false); const [key, setKey] = useState(0);
  const reload = useCallback(() => { setErr(false); hh.adminAutomation().then(setStatus).catch(() => setErr(true)); setKey((k) => k + 1); }, []);
  useEffect(() => { reload(); }, [reload]);
  if (err) return <ErrorState message="Could not load automation status." onRetry={reload} />;
  if (!status) return <Spinner />;
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 max-w-3xl">Every condition listed by NHS and MedlinePlus is tracked here. Topics we already cover are linked; the rest are drafted automatically (when enabled) into the review queue, and drafts never go live without an approver unless auto-publish is on.</p>
      <StatusPanel me={me} status={status} reload={reload} />
      <Catalog me={me} refreshKey={key} onChange={() => hh.adminAutomation().then(setStatus).catch(() => {})} />
    </div>
  );
}

export default function AdminDiscovery() {
  return <AdminShell title="Discovery and automation" render={(me) => <Body me={me} />} />;
}
