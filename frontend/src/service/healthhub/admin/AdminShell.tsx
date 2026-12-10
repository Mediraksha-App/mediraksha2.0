import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useEffect } from "react";
import toast from "react-hot-toast";
import { Container, EmptyState, HealthHubLayout, Spinner } from "../shared";
import { isLoggedIn, useEditorAccess } from "../api";
import type { AdminMe } from "../api";

const TABS = [
  { to: "/healthhub/admin", label: "Review queue", match: (p: string) => p === "/healthhub/admin" },
  { to: "/healthhub/admin/pipeline-drafts", label: "Clinical previews", match: (p: string) => p.startsWith("/healthhub/admin/pipeline-drafts") },
  { to: "/healthhub/admin/articles", label: "All articles", match: (p: string) => p.startsWith("/healthhub/admin/articles") },
  { to: "/healthhub/admin/updates", label: "Updates", match: (p: string) => p.startsWith("/healthhub/admin/updates") },
  { to: "/healthhub/admin/discovery", label: "Discovery", match: (p: string) => p.startsWith("/healthhub/admin/discovery") },
  { to: "/healthhub/admin/sources", label: "Source registry", match: (p: string) => p.startsWith("/healthhub/admin/sources") },
];

export const STATUS_STYLE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600",
  pending_review: "bg-amber-100 text-amber-800",
  approved: "bg-sky-100 text-sky-800",
  published: "bg-emerald-100 text-emerald-800",
  needs_update: "bg-orange-100 text-orange-800",
  archived: "bg-slate-200 text-slate-500",
};
export const statusLabel = (s: string) => s.replace(/_/g, " ");

export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${STATUS_STYLE[status] ?? STATUS_STYLE.draft}`}>{statusLabel(status)}</span>;
}

/** Guards every editorial page: requires a signed-in user with editorial access (checked server-side too). */
export default function AdminShell({ title, children, render }: { title: string; children?: ReactNode; render?: (me: AdminMe) => ReactNode }) {
  const access = useEditorAccess();
  const navigate = useNavigate();
  const path = useLocation().pathname;

  useEffect(() => {
    if (!isLoggedIn()) { toast("Sign in to continue."); navigate("/auth", { replace: true }); }
  }, [navigate]);

  return (
    <HealthHubLayout>
      <Container className="py-8 pb-16">
        {access === undefined ? (
          <Spinner />
        ) : access === null ? (
          <EmptyState title="Editorial access required" text="Only authorised content editors can manage HealthHub articles. If you should have access, ask an administrator." />
        ) : (
          <>
            <header className="mb-6">
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">{title}</h1>
              <p className="text-sm text-slate-500 mt-1">
                Signed in as {access.role.replace("_", " ").toLowerCase()}
                {access.can_approve ? " (can approve and publish)" : " (can edit and submit for review)"}
              </p>
              <nav aria-label="Editorial sections" className="mt-4 flex gap-1 border-b border-slate-200">
                {TABS.map((t) => (
                  <Link key={t.to} to={t.to} aria-current={t.match(path) ? "page" : undefined}
                    className={`px-3 py-2.5 text-sm font-semibold border-b-2 -mb-px ${t.match(path) ? "border-indigo-600 text-indigo-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                    {t.label}
                  </Link>
                ))}
              </nav>
            </header>
            {render ? render(access) : children}
          </>
        )}
      </Container>
    </HealthHubLayout>
  );
}
