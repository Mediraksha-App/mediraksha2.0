import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Activity, ArrowLeft, Baby, Bone, Brain, Bug, ChevronLeft, ChevronRight, Droplet, Ear, Eye,
  HeartPulse, Info, Layers, Search, Smile, Stethoscope, Wind, Bookmark, BookmarkCheck, Hand,
  Sparkles, Utensils, X, Loader2,
} from "lucide-react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import { hh, toneFor, useDebounced, useAskEnabled, useEditorAccess } from "./api";
import type { Category, ConditionCardData, Pagination, Suggestion } from "./api";

/* ── Presentation helpers ─────────────────────────────────────────────────── */

const ICONS: Record<string, ReactNode> = {
  heart: <HeartPulse size={22} />, brain: <Brain size={22} />, wind: <Wind size={22} />,
  stomach: <Utensils size={22} />, droplet: <Droplet size={22} />, bone: <Bone size={22} />,
  skin: <Hand size={22} />, kidney: <Layers size={22} />, eye: <Eye size={22} />, ear: <Ear size={22} />,
  bug: <Bug size={22} />, mind: <Smile size={22} />, blood: <Droplet size={22} />,
  ribbon: <Sparkles size={22} />, baby: <Baby size={22} />,
};
export function CategoryIcon({ icon }: { icon?: string | null }) {
  return <>{(icon && ICONS[icon]) || <Stethoscope size={22} />}</>;
}

/* ── Layout ───────────────────────────────────────────────────────────────── */

// Only Phase 1 (Explore Health + saved items) is exposed. Future HealthHub
// sections are added by appending to this list when they exist.
const HUB_NAV = [
  { to: "/healthhub", label: "Explore Health", match: (p: string) => p === "/healthhub" || p.startsWith("/healthhub/conditions") || p.startsWith("/healthhub/category") || p.startsWith("/healthhub/condition/") },
  { to: "/healthhub/saved", label: "Saved", match: (p: string) => p.startsWith("/healthhub/saved") },
];

export function HealthHubLayout({ children }: { children: ReactNode }) {
  const path = useLocation().pathname;
  const access = useEditorAccess();
  const askOn = useAskEnabled();
  const nav = [
    ...HUB_NAV,
    ...(askOn ? [{ to: "/healthhub/ask", label: "Ask", match: (p: string) => p.startsWith("/healthhub/ask") }] : []),
    ...(access?.can_edit ? [{ to: "/healthhub/admin", label: "Editorial", match: (p: string) => p.startsWith("/healthhub/admin") }] : []),
  ];
  return (
    <div className="min-h-screen bg-slate-50 font-sans flex flex-col">
      <Navbar />
      <div className="max-w-6xl w-full mx-auto px-4 md:px-6 pt-2">
        <nav aria-label="HealthHub sections" className="flex items-center gap-1 border-b border-slate-200">
          <span className="flex items-center gap-1.5 pr-4 mr-2 text-sm font-black text-slate-800">
            <Activity size={16} className="text-indigo-600" /> HealthHub
          </span>
          {nav.map((item) => {
            const active = item.match(path);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`px-3 py-3 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                  active ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <main className="flex-1 w-full">{children}</main>
      <Footer />
    </div>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`max-w-6xl mx-auto px-4 md:px-6 ${className}`}>{children}</div>;
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600 transition-colors">
      <ArrowLeft size={16} /> {label}
    </Link>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center py-20 text-slate-500">
      <Loader2 className="animate-spin text-indigo-600 mb-3" size={32} />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="bg-white border border-rose-100 rounded-2xl p-8 max-w-md mx-auto text-center shadow-sm">
      <p className="text-rose-600 font-bold mb-1">Couldn't load this page</p>
      <p className="text-slate-500 text-sm mb-5">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition-colors">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
        <Search size={22} />
      </div>
      <p className="font-bold text-slate-800">{title}</p>
      {text && <p className="text-slate-500 text-sm mt-1 max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <aside role="note" className={`flex gap-3 bg-sky-50 border border-sky-100 rounded-2xl p-4 text-sm text-sky-900 ${className}`}>
      <Info size={18} className="shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        <strong>For education only.</strong> HealthHub gives general information and does not diagnose conditions, recommend
        treatment or replace advice from a qualified healthcare professional. If you think you may have a medical problem,
        consult a doctor. In an emergency, call your local emergency number.
      </p>
    </aside>
  );
}

/* ── Cards ────────────────────────────────────────────────────────────────── */

export function CategoryCard({ c }: { c: Category }) {
  return (
    <Link
      to={`/healthhub/category/${c.slug}`}
      className="group bg-white border border-slate-100 rounded-2xl p-5 hover:border-indigo-200 hover:shadow-lg transition-all flex gap-4 items-start"
    >
      <div className={`shrink-0 w-11 h-11 rounded-xl flex items-center justify-center ${toneFor(c.id)}`}><CategoryIcon icon={c.icon} /></div>
      <div className="min-w-0">
        <h3 className="font-bold text-slate-800 group-hover:text-indigo-600 transition-colors leading-snug">{c.name}</h3>
        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{c.description}</p>
        <p className="text-xs font-semibold text-indigo-600 mt-2">
          {c.condition_count} {c.condition_count === 1 ? "condition" : "conditions"}
        </p>
      </div>
    </Link>
  );
}

export function ConditionCard({
  c, saved, onToggle, busy,
}: { c: ConditionCardData; saved?: boolean; onToggle?: (id: number) => void; busy?: boolean }) {
  return (
    <div className="relative group bg-white border border-slate-100 rounded-2xl p-5 hover:border-indigo-200 hover:shadow-lg transition-all flex flex-col">
      <Link to={`/healthhub/condition/${c.slug}`} className="flex-1 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg">
        <span className="block w-fit max-w-[calc(100%-2.25rem)] truncate text-[11px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
          {c.category_name}
        </span>
        <h3 className="font-bold text-slate-800 mt-2.5 pr-8 leading-snug group-hover:text-indigo-600 transition-colors">{c.name}</h3>
        <p className="text-sm text-slate-500 mt-1.5 line-clamp-3">{c.short_description}</p>
      </Link>
      {onToggle && (
        <button
          onClick={() => onToggle(c.id)}
          disabled={busy}
          aria-pressed={!!saved}
          aria-label={saved ? `Remove ${c.name} from saved` : `Save ${c.name}`}
          className={`absolute top-4 right-4 p-1.5 rounded-lg transition-colors disabled:opacity-50 ${
            saved ? "text-indigo-600 bg-indigo-50" : "text-slate-400 hover:text-indigo-600 hover:bg-slate-50"
          }`}
        >
          {saved ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        </button>
      )}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-slate-100 rounded-2xl p-5 animate-pulse space-y-3">
          <div className="h-4 w-24 bg-slate-100 rounded" />
          <div className="h-5 w-3/4 bg-slate-100 rounded" />
          <div className="h-3 w-full bg-slate-100 rounded" />
          <div className="h-3 w-2/3 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">{title}</h2>
      {action}
    </div>
  );
}

/* ── Pagination ───────────────────────────────────────────────────────────── */

export function PaginationBar({ p, onPage }: { p: Pagination; onPage: (n: number) => void }) {
  if (p.totalPages <= 1) return null;
  const pages: (number | "…")[] = [];
  for (let i = 1; i <= p.totalPages; i++) {
    if (i === 1 || i === p.totalPages || Math.abs(i - p.page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== "…") pages.push("…");
  }
  const btn = "min-w-9 h-9 px-2 rounded-lg text-sm font-semibold transition-colors";
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1 mt-8">
      <button className={`${btn} text-slate-600 hover:bg-white disabled:opacity-40`} disabled={p.page <= 1} onClick={() => onPage(p.page - 1)} aria-label="Previous page">
        <ChevronLeft size={18} className="mx-auto" />
      </button>
      {pages.map((n, i) =>
        n === "…" ? (
          <span key={`e${i}`} className="px-1 text-slate-400">…</span>
        ) : (
          <button
            key={n}
            onClick={() => onPage(n)}
            aria-current={n === p.page ? "page" : undefined}
            className={`${btn} ${n === p.page ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-white"}`}
          >
            {n}
          </button>
        )
      )}
      <button className={`${btn} text-slate-600 hover:bg-white disabled:opacity-40`} disabled={p.page >= p.totalPages} onClick={() => onPage(p.page + 1)} aria-label="Next page">
        <ChevronRight size={18} className="mx-auto" />
      </button>
    </nav>
  );
}

/* ── Alphabet strip ───────────────────────────────────────────────────────── */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export function AlphabetStrip({
  active, onSelect, hrefFor,
}: {
  /** Kept for callers; every letter is clickable, letters without articles just show an empty result. */
  available?: Set<string>;
  active?: string;
  onSelect?: (l: string) => void;
  hrefFor?: (l: string) => string;
}) {
  return (
    <div role="group" aria-label="Browse conditions alphabetically" className="flex flex-wrap gap-1.5">
      {ALPHABET.map((l) => {
        const cls = `w-9 h-9 rounded-lg text-sm font-bold flex items-center justify-center transition-colors ${
          active === l ? "bg-indigo-600 text-white"
            : "bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-600"
        }`;
        return hrefFor ? (
          <Link key={l} to={hrefFor(l)} className={cls} aria-current={active === l ? "true" : undefined}>{l}</Link>
        ) : (
          <button key={l} onClick={() => onSelect?.(l)} className={cls} aria-pressed={active === l}>{l}</button>
        );
      })}
    </div>
  );
}

/* ── Search box with suggestions ──────────────────────────────────────────── */

export function SearchBox({
  initial = "", placeholder = "Search conditions, symptoms or common names…", autoFocus = false,
}: { initial?: string; placeholder?: string; autoFocus?: boolean }) {
  const navigate = useNavigate();
  const [value, setValue] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const debounced = useDebounced(value.trim(), 250);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (debounced.length < 2) return;
    hh.suggest(debounced).then((r) => { if (!cancelled) { setItems(r); setActive(-1); } }).catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [debounced]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const submit = (q: string) => {
    setOpen(false);
    const t = q.trim();
    navigate(t ? `/healthhub/conditions?q=${encodeURIComponent(t)}` : "/healthhub/conditions");
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
    else if (e.key === "Escape") setOpen(false);
    else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && items[active]) navigate(`/healthhub/condition/${items[active].slug}`);
      else submit(value);
    }
  };

  const showList = open && debounced.length >= 2;

  return (
    <div ref={boxRef} className="relative w-full">
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
        <input
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls="hh-suggestions"
          aria-autocomplete="list"
          aria-label="Search conditions"
          autoFocus={autoFocus}
          value={value}
          maxLength={100}
          onChange={(e) => { setValue(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={placeholder}
          className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-28 py-4 text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
        <button
          onClick={() => submit(value)}
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors"
        >
          Search
        </button>
      </div>

      {showList && (
        <ul id="hh-suggestions" role="listbox" className="absolute z-30 mt-2 w-full bg-white border border-slate-100 rounded-2xl shadow-xl overflow-hidden">
          {items.length === 0 ? (
            <li className="px-4 py-3 text-sm text-slate-500">No matching conditions. Press Enter to search all.</li>
          ) : (
            items.map((s, i) => (
              <li key={s.slug} role="option" aria-selected={i === active}>
                <Link
                  to={`/healthhub/condition/${s.slug}`}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between gap-3 px-4 py-3 text-sm ${i === active ? "bg-indigo-50" : "hover:bg-slate-50"}`}
                >
                  <span className="font-semibold text-slate-800">
                    {s.name}
                    {s.matched_alias && s.matched_alias.toLowerCase() !== s.name.toLowerCase() && (
                      <span className="font-normal text-slate-400"> · {s.matched_alias}</span>
                    )}
                  </span>
                  <span className="text-xs text-slate-400 shrink-0">{s.category_name}</span>
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export function ClearChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button onClick={onClear} className="inline-flex items-center gap-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold px-3 py-1.5 rounded-full hover:bg-indigo-100 transition-colors">
      {label} <X size={14} />
    </button>
  );
}
