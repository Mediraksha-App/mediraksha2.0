import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ShieldAlert } from "lucide-react";
import { Container, Disclaimer, EmptyState, HealthHubLayout, Spinner } from "./shared";
import { errorMessage, formatDate, hh, isLoggedIn, useAskEnabled } from "./api";
import type { AskResult } from "./api";

const MAX = 500;

/**
 * Optional assistant. Answers come only from reviewed HealthHub articles and always show their sources.
 * The page is hidden unless the server has the assistant switched on.
 */
export default function HealthHubAsk() {
  const enabled = useAskEnabled();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const slug = params.get("condition") || undefined;
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AskResult | null>(null);

  const submit = async () => {
    if (!isLoggedIn()) { navigate("/auth"); return; }
    setBusy(true); setError(null); setResult(null);
    try {
      setResult(await hh.ask(question.trim(), slug));
    } catch (e) {
      setError(errorMessage(e, "The assistant could not answer right now."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <HealthHubLayout>
      <Container className="py-8 pb-16 max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Ask about a condition</h1>
        <p className="text-slate-600 mt-2 leading-relaxed">
          Ask a general question about a health condition. Answers are written only from HealthHub articles that a reviewer has checked, and every answer shows the articles it used.
        </p>

        {!enabled ? (
          <div className="mt-6"><EmptyState title="The assistant isn't available" text="You can still search the library for conditions and read the reviewed articles." action={<Link to="/healthhub/conditions" className="text-sm font-bold text-indigo-600 hover:underline">Browse conditions</Link>} /></div>
        ) : (
          <>
            <div role="note" className="mt-5 flex gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-900">
              <ShieldAlert size={18} className="shrink-0 mt-0.5" />
              <p>
                This cannot diagnose you or advise on medicines. In an emergency call <strong>112</strong>. Your question is sent to an external AI service to
                write the answer, so please do not include your name, phone number or other personal details. Questions are not saved.
              </p>
            </div>

            <form className="mt-6 space-y-3" onSubmit={(e) => { e.preventDefault(); if (question.trim().length >= 5) submit(); }}>
              <label htmlFor="ask-q" className="block text-sm font-bold text-slate-700">Your question{slug ? ` (about ${slug.replace(/-/g, " ")})` : ""}</label>
              <textarea id="ask-q" value={question} onChange={(e) => setQuestion(e.target.value)} rows={3} maxLength={MAX}
                placeholder="For example: What are the common risk factors for type 2 diabetes?"
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">{question.length}/{MAX}</span>
                <button type="submit" disabled={busy || question.trim().length < 5}
                  className="bg-indigo-600 text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-indigo-700 disabled:opacity-50">
                  {busy ? "Looking it up…" : isLoggedIn() ? "Ask" : "Sign in to ask"}
                </button>
              </div>
            </form>

            {busy && <div className="mt-6"><Spinner label="Reading the reviewed articles…" /></div>}
            {error && <p role="alert" className="mt-6 text-sm rounded-xl border border-rose-200 bg-rose-50 text-rose-800 px-4 py-3">{error}</p>}

            {result && (
              <section aria-live="polite" className={`mt-6 rounded-2xl border p-5 space-y-4 ${result.emergency ? "bg-rose-50 border-rose-200" : "bg-white border-slate-100"}`}>
                <p className={`leading-relaxed ${result.emergency ? "font-bold text-rose-900" : "text-slate-800"}`}>{result.answer}</p>
                {result.sources.length > 0 && (
                  <div>
                    <h2 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">Based on</h2>
                    <ul className="space-y-3">
                      {result.sources.map((s) => (
                        <li key={s.n} className="text-sm">
                          <Link to={`/healthhub/condition/${s.slug}`} className="font-bold text-indigo-600 hover:underline">[{s.n}] {s.name}</Link>
                          <span className="text-slate-500">
                            {s.reviewed_by ? ` · reviewed by ${s.reviewed_by}` : ""}{s.last_reviewed_at ? ` on ${formatDate(s.last_reviewed_at)}` : ""}
                          </span>
                          {s.references.length > 0 && (
                            <ul className="mt-1 ml-4 list-disc text-xs text-slate-500 space-y-0.5">
                              {s.references.map((r) => (
                                <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer" className="hover:underline hover:text-indigo-600">{r.title}</a></li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.disclaimer && <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">{result.disclaimer}</p>}
              </section>
            )}
          </>
        )}
        <Disclaimer className="mt-10" />
      </Container>
    </HealthHubLayout>
  );
}
