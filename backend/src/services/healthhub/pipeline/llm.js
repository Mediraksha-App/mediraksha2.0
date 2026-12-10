import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SETTINGS, PATHS } from './config.js';
import { addUsage, atomicWrite } from './state.js';

// One place that talks to an AI model. Agents call llm.json({...}) and get a parsed object back.
//   * Provider: Gemini or Anthropic, the same environment variables the existing drafter uses.
//   * Pacing: a global limiter keeps requests under HEALTHHUB_PIPELINE_RPM (default 8) so free tiers are not exhausted.
//   * Retry: temporary errors (429 / 5xx / unreadable JSON) are retried with back-off. A daily quota error raises
//     QuotaExhausted, which the orchestrator treats as "stop cleanly and resume later", never as an article failure.
//   * Tests replace the model with setLLM(fn): no network, fully deterministic.

export class QuotaExhausted extends Error {}
export class LLMError extends Error {}
/** Thrown by the "session" provider when the answer to a request has not been written yet. Not an error: resume later. */
export class SessionPending extends Error { constructor(id, label) { super(`waiting for session answer ${id} (${label})`); this.id = id; this.label = label; } }

// "session" provider (default): no API key. Each request is written to content-pipeline/llm-queue/requests/<id>.json and
// answered by Claude in the working session, which writes llm-queue/responses/<id>.json. The id is a hash of the request,
// so identical requests reuse the stored answer and a resumed run never asks twice.
export const QUEUE = { req: path.join(PATHS.root, 'llm-queue', 'requests'), res: path.join(PATHS.root, 'llm-queue', 'responses') };
export const useSession = () => (process.env.HEALTHHUB_PIPELINE_PROVIDER || 'session') === 'session';
export const requestId = (label, system, user) => crypto.createHash('sha1').update(`${label}
${system}
${user}`).digest('hex').slice(0, 16);
export const pendingRequests = () => (fs.existsSync(QUEUE.req) ? fs.readdirSync(QUEUE.req).filter((f) => f.endsWith('.json') && !fs.existsSync(path.join(QUEUE.res, f))).map((f) => f.slice(0, -5)) : []);

let override = null;
export const setLLM = (fn) => { override = fn; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const provider = () => {
  if (useSession()) return 'session';
  const want = String(process.env.HEALTHHUB_DRAFT_PROVIDER || '').toLowerCase();
  if (want === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (want === 'anthropic' && process.env.ANTHROPIC_API_KEY) return 'anthropic';
  if (want) return null;
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
};
export const llmAvailable = () => !!override || !!provider();
export const modelName = () => process.env.HEALTHHUB_PIPELINE_MODEL
  || (provider() === 'session' ? 'Claude (working session)' : '')
  || (provider() === 'anthropic' ? 'claude-sonnet-5-5' : 'gemini-2.5-flash');

// Serialised pacing: each request waits for its slot, spaced 60/RPM seconds apart.
let nextSlot = 0;
const waitSlot = async () => {
  const gap = 60000 / Math.max(1, SETTINGS.requestsPerMinute());
  const t = Date.now();
  const at = Math.max(t, nextSlot);
  nextSlot = at + gap;
  if (at > t) await sleep(at - t);
};

const post = async (url, headers, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(180000) });
  const text = await res.text();
  if (!res.ok) {
    const e = new LLMError(`AI provider HTTP ${res.status}: ${text.slice(0, 300)}`);
    e.status = res.status; e.body = text;
    throw e;
  }
  return JSON.parse(text);
};

const callProvider = async ({ system, user, maxTokens }) => {
  if (provider() === 'gemini') {
    const base = process.env.HEALTHHUB_GEMINI_URL || 'https://generativelanguage.googleapis.com/v1beta';
    const b = await post(`${base}/models/${encodeURIComponent(modelName())}:generateContent`, { 'x-goog-api-key': process.env.GEMINI_API_KEY }, {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { responseMimeType: 'application/json', maxOutputTokens: maxTokens, temperature: 0.3 },
    });
    const cand = b.candidates?.[0];
    const text = (cand?.content?.parts || []).filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('');
    return { text, truncated: cand?.finishReason === 'MAX_TOKENS', usage: { input: b.usageMetadata?.promptTokenCount, output: b.usageMetadata?.candidatesTokenCount } };
  }
  const b = await post(process.env.HEALTHHUB_AI_URL || 'https://api.anthropic.com/v1/messages',
    { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    { model: modelName(), max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] });
  return { text: (b.content || []).filter((x) => x.type === 'text').map((x) => x.text).join(''), truncated: b.stop_reason === 'max_tokens', usage: { input: b.usage?.input_tokens, output: b.usage?.output_tokens } };
};

export const parseJson = (text) => {
  const a = text.indexOf('{'); const b = text.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(text.slice(a, b + 1)); } catch { return null; }
};

const dailyQuota = (e) => e.status === 429 && /PerDay|per day|daily/i.test(e.body || '');
const retryDelayMs = (e) => {
  const m = /retry in ([\d.]+)s|"retryDelay":\s*"(\d+)s"/i.exec(e.body || '');
  return m ? Math.ceil(parseFloat(m[1] || m[2]) * 1000) + 1000 : 0;
};

/**
 * Asks the model for a JSON object. `label` names the agent (used by tests and logs).
 * Throws QuotaExhausted when the daily quota is gone, LLMError after three failed attempts.
 */
export const json = async ({ label, system, user, maxTokens = 8000 }) => {
  if (override) {
    const out = await override({ label, system, user });
    addUsage({ input: 0, output: 0 });
    return out;
  }
  if (useSession()) {
    const id = requestId(label, system, user);
    const resFile = path.join(QUEUE.res, `${id}.json`);
    if (fs.existsSync(resFile)) {
      const parsed = parseJson(fs.readFileSync(resFile, 'utf8'));
      if (parsed) { addUsage({ input: 0, output: 0 }); return parsed; }
      fs.renameSync(resFile, `${resFile}.invalid`); // unreadable answer: ask again
    }
    const reqFile = path.join(QUEUE.req, `${id}.json`);
    if (!fs.existsSync(reqFile)) atomicWrite(reqFile, JSON.stringify({ id, label, system, user, maxTokens }, null, 1));
    throw new SessionPending(id, label);
  }
  if (!provider()) throw new LLMError('No AI key configured (set GEMINI_API_KEY or ANTHROPIC_API_KEY)');
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    await waitSlot();
    try {
      const r = await callProvider({ system, user, maxTokens });
      addUsage(r.usage || {});
      const parsed = parseJson(r.text);
      if (parsed) return parsed;
      last = new LLMError(r.truncated ? 'model output was cut off (too long)' : 'model did not return valid JSON');
    } catch (e) {
      if (e.status === 429) {
        const message = dailyQuota(e)
          ? 'AI provider daily quota reached; resume later'
          : 'AI provider rate or quota limit reached; paused without marking the article failed';
        throw new QuotaExhausted(message);
      }
      last = e;
      const transient = (e.status >= 500 && e.status < 600) || e.name === 'TimeoutError' || e.name === 'TypeError';
      if (!transient) throw e;
      await sleep(retryDelayMs(e) || 8000 * attempt);
    }
  }
  throw last;
};
