import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CardGridSkeleton, ErrorState } from "../shared";
import { errorDetails, errorMessage, formatDate, hh } from "../api";
import type { AdminMe, Source } from "../api";
import AdminShell from "./AdminShell";

const REUSE = [["unknown", "Unknown"], ["allowed", "Allowed"], ["conditional", "Conditional"], ["not_allowed", "Not allowed"]];
const PERMISSION = [["needs_legal_review", "Needs legal review"], ["approved", "Approved by legal review"], ["restricted", "Restricted"], ["denied", "Denied (blocks publishing)"]];
const TYPES = ["government", "international_body", "public_health_agency", "academic", "publisher", "other"];
const input = "w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50 disabled:text-slate-500";
const L = ({ t, children }: { t: string; children: React.ReactNode }) => (
  <label className="block"><span className="block text-xs font-bold text-slate-600 mb-1">{t}</span>{children}</label>
);

function SourceCard({ s, me, onSaved }: { s: Source; me: AdminMe; onSaved: (s: Source) => void }) {
  const [f, setF] = useState({
    licence_name: s.licence_name ?? "", licence_url: s.licence_url ?? "", terms_url: s.terms_url ?? "", commercial_reuse: s.commercial_reuse,
    reuse_permission_status: s.reuse_permission_status, attribution_requirements: s.attribution_requirements ?? "", refresh_policy: s.refresh_policy ?? "",
    last_checked_at: s.last_checked_at ? s.last_checked_at.slice(0, 10) : "", is_active: s.is_active,
  });
  const [busy, setBusy] = useState(false);
  const ro = !me.can_approve;
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      onSaved(await hh.adminSourceUpdate(s.id, { ...f, last_checked_at: f.last_checked_at || null } as Partial<Source>));
      toast.success("Source updated");
    } catch (e) {
      toast.error([errorMessage(e), ...errorDetails(e)].join(": "));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="bg-white border border-slate-100 rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-bold text-slate-900">{s.name}</h2>
          <a href={s.website_url} target="_blank" rel="noopener noreferrer" className="text-sm text-indigo-600 hover:underline">{s.website_url}</a>
        </div>
        <span className="text-xs text-slate-400">
          {s.source_type.replace(/_/g, " ")} · {s.api_available ? "API/feed available" : "no API recorded"} · last checked {s.last_checked_at ? formatDate(s.last_checked_at) : "never"}
        </span>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <L t="Reuse permission (legal review outcome)">
          <select disabled={ro} value={f.reuse_permission_status} onChange={(e) => set("reuse_permission_status", e.target.value)} className={input}>
            {PERMISSION.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </L>
        <L t="Commercial reuse">
          <select disabled={ro} value={f.commercial_reuse} onChange={(e) => set("commercial_reuse", e.target.value)} className={input}>
            {REUSE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </L>
        <L t="Licence name"><input disabled={ro} value={f.licence_name} onChange={(e) => set("licence_name", e.target.value)} className={input} /></L>
        <L t="Licence URL"><input disabled={ro} value={f.licence_url} onChange={(e) => set("licence_url", e.target.value)} className={input} /></L>
        <L t="Terms and conditions URL"><input disabled={ro} value={f.terms_url} onChange={(e) => set("terms_url", e.target.value)} className={input} /></L>
        <L t="Last checked"><input disabled={ro} type="date" value={f.last_checked_at} onChange={(e) => set("last_checked_at", e.target.value)} className={input} /></L>
      </div>
      <L t="Attribution requirements"><textarea disabled={ro} value={f.attribution_requirements} onChange={(e) => set("attribution_requirements", e.target.value)} rows={2} className={input} /></L>
      <L t="Refresh requirements"><textarea disabled={ro} value={f.refresh_policy} onChange={(e) => set("refresh_policy", e.target.value)} rows={2} className={input} /></L>
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input disabled={ro} type="checkbox" checked={f.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Active
        </label>
        {!ro && (
          <button disabled={busy} onClick={save} className="bg-indigo-600 text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-indigo-700 disabled:opacity-50">
            Save source
          </button>
        )}
      </div>
    </section>
  );
}

function NewSource({ onCreated }: { onCreated: (s: Source) => void }) {
  const blank = { name: "", website_url: "", source_type: "other", terms_url: "" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      onCreated(await hh.adminSourceCreate({ ...f, terms_url: f.terms_url || null } as Partial<Source>));
      setF(blank);
      toast.success("Source added. It starts as “needs legal review”.");
    } catch (e) {
      toast.error([errorMessage(e), ...errorDetails(e)].join(": "));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 space-y-4">
      <h2 className="font-bold text-slate-900">Add a source</h2>
      <p className="text-sm text-slate-500">
        New sources always start as “needs legal review” with unknown commercial reuse. Do not assume content can be reused because it is publicly visible.
      </p>
      <div className="grid md:grid-cols-2 gap-4">
        <L t="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></L>
        <L t="Official website (https://…)"><input value={f.website_url} onChange={(e) => setF({ ...f, website_url: e.target.value })} className={input} /></L>
        <L t="Type">
          <select value={f.source_type} onChange={(e) => setF({ ...f, source_type: e.target.value })} className={input}>
            {TYPES.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
          </select>
        </L>
        <L t="Terms URL (optional)"><input value={f.terms_url} onChange={(e) => setF({ ...f, terms_url: e.target.value })} className={input} /></L>
      </div>
      <button disabled={busy || !f.name.trim() || !f.website_url.trim()} onClick={create} className="bg-indigo-600 text-white text-sm font-bold px-4 py-2 rounded-xl hover:bg-indigo-700 disabled:opacity-50">
        Add source
      </button>
    </section>
  );
}

export default function AdminSources() {
  const [sources, setSources] = useState<Source[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    try { setSources(await hh.adminSources()); } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <AdminShell
      title="Source registry"
      render={(me) => (
        <div className="space-y-5">
          <p className="text-sm text-slate-600 max-w-3xl">
            Each source has its own licence and reuse rules. Records here are working notes for legal review. They are not a statement that any use is legally cleared.
            {!me.can_approve && " Only approvers can change licensing decisions."}
          </p>
          {error ? <ErrorState message={error} onRetry={load} /> : !sources ? <CardGridSkeleton count={2} /> : (
            <>
              {sources.map((s) => (
                <SourceCard key={s.id} s={s} me={me} onSaved={(n) => setSources((all) => all!.map((x) => (x.id === n.id ? n : x)))} />
              ))}
              {me.can_approve && <NewSource onCreated={(n) => setSources((all) => [...(all ?? []), n])} />}
            </>
          )}
        </div>
      )}
    />
  );
}
