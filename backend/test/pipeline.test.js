import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Content pipeline tests. A temporary folder holds all pipeline state; the AI model and source pages are faked,
// so nothing external is called. The integration group uses the real database with one private test condition
// (draft, never public) that is removed again at the end.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hh-pipeline-'));
process.env.HEALTHHUB_PIPELINE_DIR = tmp;
process.env.HEALTHHUB_PIPELINE_QUIET = '1';
process.env.HEALTHHUB_PIPELINE_RPM = '100000';

const cfg = await import('../src/services/healthhub/pipeline/config.js');
const S = await import('../src/services/healthhub/pipeline/state.js');
const llm = await import('../src/services/healthhub/pipeline/llm.js');
const rules = await import('../src/services/healthhub/pipeline/articleRules.js');
const T = await import('../src/services/healthhub/pipeline/text.js');
const inventory = await import('../src/services/healthhub/pipeline/inventory.js');
const researchAgent = await import('../src/services/healthhub/pipeline/agents/research.js');
const editorial = await import('../src/services/healthhub/pipeline/agents/editorial.js');
const seoAgent = await import('../src/services/healthhub/pipeline/agents/seo.js');
const compliance = await import('../src/services/healthhub/pipeline/agents/compliance.js');
const qa = await import('../src/services/healthhub/pipeline/agents/qa.js');

// ── Fake content ─────────────────────────────────────────────────────────────
const SUBJ = ['Many people', 'Some adults', 'Older people', 'Children', 'Most patients', 'A person', 'Families', 'Doctors', 'Nurses', 'Workers'];
const VERB = ['often notice', 'sometimes report', 'may describe', 'can feel', 'usually mention', 'might see', 'commonly face', 'rarely meet'];
const OBJ = ['a tired body', 'a dry mouth', 'a sore back', 'a light head', 'a warm skin', 'a slow day', 'a calm mind', 'a mild ache', 'a clear sign', 'a small change', 'a heavy chest', 'a quick pulse'];
const para = (seed, n = 5) => Array.from({ length: n }, (_, i) => `${SUBJ[(seed + i) % SUBJ.length]} ${VERB[(seed * 3 + i) % VERB.length]} ${OBJ[(seed * 5 + i * 2) % OBJ.length]} in this condition.`).join(' ');
const body = (seed) => `${para(seed)}\n\n### Key points\n\n${para(seed + 1, 4)}\n\n- ${para(seed + 2, 1)}\n- ${para(seed + 3, 1)}`;
export const fakeArticle = (over = {}) => {
  const sections = {};
  let s = 1;
  for (const k of cfg.SECTION_KEYS.filter((x) => x !== 'types' && x !== 'faq')) sections[k] = body(s++);
  sections.when_to_seek_care += '\n\nCall your local emergency number (112 in India) if the signs get worse fast.';
  sections.faq = [1, 2, 3, 4, 5].map((i) => `### Question number ${['one', 'two', 'three', 'four', 'five'][i - 1]} about this condition?\n\n${para(i + 20, 3)}`).join('\n\n');
  const section_sources = Object.fromEntries(Object.keys(sections).map((k) => [k, ['S1', 'S2']]));
  return { short_description: 'A test condition used only to check the content pipeline works end to end.', aliases: ['Testitis'], sections, section_sources, uncertainty_notes: [], ...over };
};
const fakeNotes = () => {
  const claim = (t) => ({ claim: `${t} is stated by the pages in a plain way.`, src: ['S1', 'S2'] });
  const notes = {};
  for (const a of researchAgent.AREAS) notes[a] = [claim(`${a} one`), claim(`${a} two`), claim(`${a} three`)];
  return { condition_type: 'test', pages: [{ id: 'S1', published: '2025-01-02' }, { id: 'S2', published: null }], notes, faq_candidates: [], conflicts: [], gaps: [], aliases: ['Testitis'] };
};
const PAGE = (w) => `${w} official page text. `.repeat(40) + 'This text is only used by tests and shares nothing with the generated article. '.repeat(10);

// ── Unit tests (no database) ─────────────────────────────────────────────────

describe('source discovery helpers', () => {
  test('looksOnTopic accepts a page about the condition and rejects menus and short pages', async () => {
    const { looksOnTopic } = await import('../src/services/healthhub/pipeline/sources.js');
    assert.equal(looksOnTopic('Snakebite first aid and snakebite symptoms. '.repeat(60), 'Snakebite'), true);
    assert.equal(looksOnTopic('menu link '.repeat(400), 'Snakebite'), false);
    assert.equal(looksOnTopic('Snakebite snakebite snakebite snakebite', 'Snakebite'), false);
    assert.equal(looksOnTopic('Viral hepatitis facts. Hepatitis A spreads. Hepatitis B spreads. '.repeat(40), 'Hepatitis E'), false);
    assert.equal(looksOnTopic('Heatstroke is serious. Heatstroke needs care. Heatstroke signs. '.repeat(40), 'Heat-related illness and heatstroke'), true);
  });
  test('reviewed extra hosts are not authoritative, and removed hosts are neither', () => {
    assert.equal(cfg.isReviewedExtra('https://en.wikipedia.org/wiki/Hives'), true);
    assert.equal(cfg.isAuthoritative('https://en.wikipedia.org/wiki/Hives'), false);
    for (const u of ['https://my.clevelandclinic.org/health/x', 'https://www.mayoclinic.org/x', 'https://www.hopkinsmedicine.org/x']) {
      assert.equal(cfg.isAuthoritative(u), false); assert.equal(cfg.isReviewedExtra(u), false);
    }
  });
});

describe('inventory logic', () => {
  test('word order does not hide a duplicate; broad aliases are not flagged', () => {
    const rows = [
      { slug: 'a', name: 'Type 2 diabetes', aliases: [] }, { slug: 'b', name: 'Diabetes type 2', aliases: [] },
      { slug: 'c', name: 'Asthma', aliases: ['lung condition'] }, { slug: 'd', name: 'Bronchitis', aliases: ['lung condition'] },
    ];
    const d = inventory.detectDuplicates(rows);
    assert.deepEqual(d.get('a'), ['b']); assert.deepEqual(d.get('b'), ['a']);
    assert.equal(d.has('c'), false); assert.equal(d.has('d'), false);
  });
  test('completeness classes', () => {
    assert.equal(inventory.assessCompleteness({ article_exists: false, sections: [], words: 0 }).completeness, 'missing');
    assert.equal(inventory.assessCompleteness({ article_exists: true, sections: ['overview'], words: 900 }).completeness, 'incomplete');
    const core = ['overview', 'symptoms', 'causes', 'treatment', 'prevention', 'when_to_seek_care'];
    assert.equal(inventory.assessCompleteness({ article_exists: true, sections: core, words: 400 }).completeness, 'needs_enrichment');
    assert.equal(inventory.assessCompleteness({ article_exists: true, sections: [...core, 'understanding', 'living_with', 'faq'], words: 1300 }).completeness, 'complete');
  });
  test('recognized official sources include NICE and WMO', () => {
    assert.equal(cfg.isAuthoritative('https://www.nice.org.uk/guidance/ng148'), true);
    assert.equal(cfg.orgOf('https://www.nice.org.uk/guidance/ng148'), 'National Institute for Health and Care Excellence (NICE)');
    assert.equal(cfg.isAuthoritative('https://wmo.int/topics/dust-storms'), true);
    assert.equal(cfg.orgOf('https://wmo.int/topics/dust-storms'), 'World Meteorological Organization (WMO)');
  });
});

describe('article rules and safety', () => {
  const ok = fakeArticle();
  test('a well formed article passes', () => assert.deepEqual(rules.checkArticle(ok), []));
  const bad = (patch) => rules.checkArticle(fakeArticle({ sections: { ...ok.sections, ...patch } }));
  test('doses, hotlines, links, absolute claims and self-diagnosis are rejected', () => {
    assert.ok(bad({ treatment: `${ok.sections.treatment}\n\nTake 500 mg twice a day.` }).some((p) => /dose/.test(p)));
    assert.ok(bad({ treatment: `${ok.sections.treatment}\n\nCall 911 now.` }).some((p) => /hotline/.test(p)));
    assert.ok(bad({ causes: `${ok.sections.causes}\n\nSee https://example.com now.` }).some((p) => /link/.test(p)));
    assert.ok(bad({ treatment: `${ok.sections.treatment}\n\nThis is a guaranteed cure.` }).some((p) => /absolute/.test(p)));
    assert.ok(bad({ diagnosis: `${ok.sections.diagnosis}\n\nYou definitely have it if tired.` }).some((p) => /self-diagnosis/.test(p)));
  });
  test('missing required section, short FAQ and missing emergency wording are rejected', () => {
    assert.ok(rules.checkArticle(fakeArticle({ sections: { ...ok.sections, symptoms: '' } })).some((p) => /symptoms/.test(p)));
    assert.ok(bad({ faq: '### Only one?\n\nAnswer.' }).some((p) => /faq/.test(p)));
    assert.ok(bad({ when_to_seek_care: 'See a doctor sometime.' }).some((p) => /emergency/.test(p)));
  });
  test('readability and overlap helpers', () => {
    assert.ok(T.readingEase(para(1, 8)) > 60);
    assert.equal(T.overlapRatio('one two three four five six seven', 'alpha beta gamma delta epsilon zeta eta'), 0);
    const s = 'the quick brown fox jumps over the lazy dog again and again today';
    assert.ok(T.overlapRatio(s, s) > 0.99);
  });
});

describe('research completeness check', () => {
  test('rejects claims with unknown source ids and missing key areas', () => {
    const r = fakeNotes(); r.notes.symptoms = [{ claim: 'Symptoms are described by the page.', src: ['S9'] }]; r.notes.treatment = [];
    const p = researchAgent.checkResearch(r, ['S1', 'S2']);
    assert.ok(p.some((x) => /no valid source id/.test(x))); assert.ok(p.some((x) => /treatment/.test(x)));
  });
  test('accepts complete notes and counts multi-source claims', () => {
    const p = researchAgent.checkResearch(fakeNotes(), ['S1', 'S2']);
    assert.equal(p.length, 0); assert.equal(p.stats.multi_source, p.stats.claims);
  });
});

describe('pipeline model quota handling', () => {
  test('a provider 429 pauses without retrying or treating the article as failed', async () => {
    const http = await import('node:http');
    let requests = 0;
    const server = http.createServer((_req, res) => {
      requests++;
      res.writeHead(429, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'rate limit exceeded' } }));
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const old = {
      provider: process.env.HEALTHHUB_PIPELINE_PROVIDER,
      key: process.env.GEMINI_API_KEY,
      url: process.env.HEALTHHUB_GEMINI_URL,
    };
    process.env.HEALTHHUB_PIPELINE_PROVIDER = 'gemini';
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.HEALTHHUB_GEMINI_URL = `http://127.0.0.1:${server.address().port}/v1beta`;
    try {
      await assert.rejects(
        llm.json({ label: 'research', system: 'test', user: 'test' }),
        (error) => error instanceof llm.QuotaExhausted && /rate or quota limit/.test(error.message),
      );
      assert.equal(requests, 1);
    } finally {
      server.close();
      if (old.provider === undefined) delete process.env.HEALTHHUB_PIPELINE_PROVIDER; else process.env.HEALTHHUB_PIPELINE_PROVIDER = old.provider;
      if (old.key === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = old.key;
      if (old.url === undefined) delete process.env.HEALTHHUB_GEMINI_URL; else process.env.HEALTHHUB_GEMINI_URL = old.url;
    }
  });
});

describe('editorial guard rails', () => {
  const a = fakeArticle();
  test('editing may not add new figures or drop sections', () => {
    const withNumber = { sections: { ...a.sections, causes: `${a.sections.causes}\n\nAbout 40 people in a hundred are affected.` } };
    assert.ok(editorial.validateEdit(a, withNumber).some((p) => /new figures/.test(p)));
    const { faq, ...rest } = a.sections;
    assert.ok(editorial.validateEdit(a, { sections: rest }).some((p) => /set of sections/.test(p)));
  });
  test('an unchanged article passes', () => assert.deepEqual(editorial.validateEdit(a, { sections: a.sections }), []));
});

describe('SEO validation', () => {
  const valid = new Set(['asthma', 'copd']);
  const good = { seo_title: 'Testitis: symptoms, causes and care', meta_description: 'A clear and honest summary of the condition, how it is found, how it is managed and when to see a doctor.', keywords: ['testitis', 'testitis symptoms', 'testitis care'], related_slugs: ['asthma'] };
  test('accepts valid metadata', () => assert.deepEqual(seoAgent.validateSeo(good, 'self', valid), []));
  test('rejects invented related slugs, self links and absolute claims', () => {
    assert.ok(seoAgent.validateSeo({ ...good, related_slugs: ['made-up'] }, 'self', valid).length);
    assert.ok(seoAgent.validateSeo({ ...good, related_slugs: ['self'] }, 'self', new Set(['self'])).length);
    assert.ok(seoAgent.validateSeo({ ...good, seo_title: 'Guaranteed cure for testitis in days' }, 'self', valid).length);
  });
});

describe('compliance agent', () => {
  const research = { sources: [{ id: 'S1', org: 'NHS', title: 'T1', url: 'https://www.nhs.uk/a', accessed: '2026-01-01' }, { id: 'S2', org: 'WHO', title: 'T2', url: 'https://www.who.int/b', accessed: '2026-01-01' }], conflicts: [], gaps: [] };
  const article = fakeArticle();
  const refs = compliance.buildReferences(research, article, [{ reference_title: 'India page', reference_url: 'https://tbcindia.mohfw.gov.in/', licence_status: 'link_only' }]);
  test('references keep existing links and add accessed sources', () => {
    assert.equal(refs.length, 3); assert.ok(refs.every((r) => r.reference_url && r.reference_title));
  });
  test('existing reference dates read back from the database as Dates become YYYY-MM-DD', () => {
    const [kept] = compliance.buildReferences({ sources: [] }, article, [{ reference_title: 'Old', reference_url: 'https://www.who.int/old',
      access_date: new Date(2026, 11, 9), publication_date: 'not a date' }]);
    assert.equal(kept.access_date, '2026-12-09'); assert.equal(kept.publication_date, null);
  });
  test('independent text passes; copied text fails', async () => {
    const texts = [{ id: 'S1', org: 'NHS', text: PAGE('first') }, { id: 'S2', org: 'WHO', text: PAGE('second') }];
    const good = await compliance.run(research, article, { references: refs, texts });
    assert.equal(good.pass, true, good.flags.join('; '));
    const copied = { ...texts[0], text: T.wordsOf(rules.articleText(article)).slice(0, 400).join(' ') };
    const bad = await compliance.run(research, article, { references: refs, texts: [copied, texts[1]] });
    assert.equal(bad.pass, false); assert.ok(bad.flags.some((f) => /identical|match/.test(f)));
  });
  test('unverified similarity and uncited sections are flags, not silent passes', async () => {
    const noCite = fakeArticle({ section_sources: { overview: ['S1'] } });
    const r = await compliance.run(research, noCite, { references: refs, texts: [{ id: 'S1', org: 'NHS', text: PAGE('x') }, { id: 'S2', org: 'WHO', text: PAGE('y') }] });
    assert.equal(r.pass, false); assert.ok(r.flags.some((f) => /no cited source/.test(f)));
  });
});

describe('quality scoring', () => {
  const research = { sources: [{ id: 'S1' }, { id: 'S2' }, { id: 'S3' }], stats: { claims: 60, multi_source: 30 } };
  const refs = [{ reference_title: 'a', reference_url: 'https://www.nhs.uk/a', access_date: '2026-01-01' }, { reference_title: 'b', reference_url: 'https://www.who.int/b', access_date: '2026-01-01' }];
  const art = fakeArticle({ section_sources: Object.fromEntries(cfg.SECTION_KEYS.map((k) => [k, ['S1', 'S2', 'S3']])) });
  const base = { research, article: art, review: { verdict: 'pass', issues: [] }, compliance: { pass: true, max_overlap: 0.01, sources_cited: ['S1', 'S2', 'S3'] }, seo: { generated_by: 'model' }, references: refs };
  test('a strong article passes', () => { const r = qa.run(base); assert.ok(r.overall >= 80, JSON.stringify(r)); assert.equal(r.pass, true, r.reasons.join('; ')); });
  test('a failed gate can never be outweighed by a high score', () => {
    const r = qa.run({ ...base, compliance: { ...base.compliance, pass: false } });
    assert.ok(r.overall >= 80); assert.equal(r.pass, false); assert.ok(r.reasons.some((x) => /compliance_passed/.test(x)));
    assert.equal(qa.run({ ...base, review: { verdict: 'revise', issues: [] } }).pass, false);
  });
  test('duplicates are reported as a failure', () => assert.equal(qa.run({ ...base, duplicates: ['other'] }).pass, false));
});

describe('state: checkpoints, atomic files and lock', () => {
  test('ledger survives a restart and records stages', () => {
    S.resetLedgerForTests(); S.loadLedger();
    const rec = S.ensureRecord({ slug: 'unit-a', name: 'Unit A', category: 'x', condition_id: 1 });
    S.stageDone(rec, 'research', { claims: 12 }); S.setStatus(rec, cfg.STATUS.DRAFT_GENERATED);
    S.resetLedgerForTests(); S.loadLedger();
    const again = S.getRecord('unit-a');
    assert.equal(again.stages.research.status, 'passed'); assert.equal(again.stages.draft.status, 'pending'); assert.equal(again.status, 'draft_generated');
    assert.equal(fs.readdirSync(tmp).some((f) => f.endsWith('.tmp')), false);
  });
  test('only one process may hold the lock', () => {
    assert.equal(S.acquireLock(), true);
    fs.writeFileSync(cfg.PATHS.lock, JSON.stringify({ pid: process.ppid || 1 })); // another live process
    assert.equal(S.acquireLock(), process.ppid ? false : true);
    fs.writeFileSync(cfg.PATHS.lock, JSON.stringify({ pid: 99999999 })); // dead process: stale lock is replaced
    assert.equal(S.acquireLock(), true);
    S.releaseLock();
  });
  test('JSON parser tolerates text around the object', () => assert.deepEqual(llm.parseJson('x {"a":1} y'), { a: 1 }));
});

// ── Integration (database) ───────────────────────────────────────────────────

let pool; let dbOk = false; let testId; let relSlug; const SLUG = 'zz-pipeline-test-condition';
const URLS = ['https://www.nhs.uk/conditions/zz-pipeline-test/', 'https://www.who.int/news-room/fact-sheets/detail/zz-pipeline-test'];

describe('pipeline end to end (fake AI, real database)', () => {
  let orch; let sources; let save; let svc;
  let pipeline;
  const calls = []; let script = {};
  const fakeLlm = async ({ label }) => {
    calls.push(label);
    if (script[label]) { const r = await script[label](label, calls.filter((c) => c === label).length); if (r !== undefined) return r; }
    if (label === 'research') return fakeNotes();
    if (label === 'writer' || label === 'writer-revise') return fakeArticle();
    if (label === 'medical-review') return { verdict: 'pass', issues: [], unsupported_claims: [], safety_gaps: [], summary: 'ok' };
    if (label === 'editorial') return { sections: fakeArticle().sections, changes: ['none'] };
    if (label === 'seo') return { seo_title: 'Testitis: symptoms, causes and care', meta_description: 'A clear and honest summary of the condition, how it is found, how it is managed and when to see a doctor.', keywords: ['testitis', 'testitis symptoms', 'testitis care'], related_slugs: [relSlug] };
    throw new Error(`unexpected label ${label}`);
  };
  const inv = () => ({ slug: SLUG, name: 'Zz pipeline test condition', category: 'cardiovascular', condition_id: testId });
  const fresh = () => { calls.length = 0; script = {}; S.resetLedgerForTests(); fs.rmSync(cfg.PATHS.ledger, { force: true }); fs.rmSync(cfg.PATHS.artifacts, { recursive: true, force: true }); S.loadLedger(); };

  before(async () => {
    try {
      await import('dotenv/config');
      ({ pool } = await import('../src/config/db.js'));
      await pool.query('SELECT 1');
      const setup = await import('../src/services/healthhub/healthhubSetup.js');
      await setup.applyHealthHubSchema();
      orch = await import('../src/services/healthhub/pipeline/orchestrator.js');
      pipeline = await import('../src/services/healthhub/pipeline/index.js');
      sources = await import('../src/services/healthhub/pipeline/sources.js');
      sources.setLister(async () => []); // never search the internet in tests
      save = await import('../src/services/healthhub/pipeline/save.js');
      svc = await import('../src/services/healthhub/healthhubService.js');
      const cat = (await pool.query(`SELECT id FROM health_categories WHERE slug = 'cardiovascular'`)).rows[0];
      await pool.query('DELETE FROM health_conditions WHERE slug = $1', [SLUG]);
      testId = (await pool.query(
        `INSERT INTO health_conditions (name, slug, short_description, category_id, status) VALUES ('Zz pipeline test condition',$1,'Private test condition for the content pipeline.',$2,'draft') RETURNING id`, [SLUG, cat.id])).rows[0].id;
      await pool.query(`INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order) VALUES ($1,'overview','Overview','Old overview text.',1)`, [testId]);
      for (const [i, u] of URLS.entries()) {
        await pool.query(`INSERT INTO health_condition_references (condition_id, reference_title, reference_url, licence_status, display_order) VALUES ($1,$2,$3,'link_only',$4)`, [testId, `Test page ${i + 1}`, u, i]);
      }
      relSlug = (await pool.query(`SELECT slug FROM health_conditions WHERE status = 'published' ORDER BY slug LIMIT 1`)).rows[0].slug;
      llm.setLLM(fakeLlm);
      sources.setFetcher(async (url) => PAGE(url.includes('nhs') ? 'alpha' : 'omega'));
      dbOk = true;
    } catch (e) { console.warn('database not reachable, integration tests skipped:', e.message); }
  });
  after(async () => {
    if (pool) { if (testId) await pool.query('DELETE FROM health_conditions WHERE id = $1', [testId]); await pool.end(); }
    llm.setLLM(null); fs.rmSync(tmp, { recursive: true, force: true });
  });

  test('migration is idempotent and allows the new section types', async (t) => {
    if (!dbOk) return t.skip('no database');
    const setup = await import('../src/services/healthhub/healthhubSetup.js');
    await setup.applyHealthHubSchema(); await setup.applyHealthHubSchema();
    await pool.query(`INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order) VALUES ($1,'faq','FAQ','x',99)`, [testId]);
    await pool.query(`DELETE FROM health_condition_sections WHERE condition_id = $1 AND section_type = 'faq'`, [testId]);
    await assert.rejects(pool.query(`INSERT INTO health_condition_sections (condition_id, section_type, title, content) VALUES ($1,'bogus','x','x')`, [testId]));
  });

  test('supplemental source candidates stay pipeline-only and merge with registered references', async (t) => {
    if (!dbOk) return t.skip('no database');
    const refCount = (await pool.query('SELECT COUNT(*)::int AS n FROM health_condition_references WHERE condition_id = $1', [testId])).rows[0].n;
    fs.writeFileSync(cfg.PATHS.sourceCandidates, JSON.stringify({
      [SLUG]: [{ title: 'NICE acute kidney injury guideline', url: 'https://www.nice.org.uk/guidance/ng148' }],
    }));
    try {
      const candidates = await sources.candidateSources(testId, SLUG);
      assert.equal(candidates.some((c) => c.url === 'https://www.nice.org.uk/guidance/ng148' && c.authoritative), true);
      assert.equal((await pool.query('SELECT COUNT(*)::int AS n FROM health_condition_references WHERE condition_id = $1', [testId])).rows[0].n, refCount);
    } finally {
      fs.rmSync(cfg.PATHS.sourceCandidates, { force: true });
    }
  });

  test('full run: every stage passes, content is saved for review and never published', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL, JSON.stringify(rec.manual_review || rec.last_error));
    for (const s of cfg.STAGES) assert.equal(rec.stages[s].status, 'passed', s);
    assert.equal(S.loadArtifact(SLUG, 'seo').generated_by, 'model');
    assert.deepEqual(calls, ['research', 'writer', 'medical-review', 'editorial', 'seo']);
    const c = (await pool.query('SELECT status, review_status, reviewed_by FROM health_conditions WHERE id = $1', [testId])).rows[0];
    assert.equal(c.status, 'draft'); assert.equal(c.review_status, 'unreviewed'); assert.equal(c.reviewed_by, null);
    const secs = (await pool.query('SELECT section_type FROM health_condition_sections WHERE condition_id = $1', [testId])).rows.map((r) => r.section_type);
    assert.ok(secs.includes('faq') && secs.includes('living_with') && secs.includes('understanding'));
    const meta = (await pool.query('SELECT * FROM health_article_meta WHERE condition_id = $1', [testId])).rows[0];
    assert.equal(meta.pipeline_status, 'awaiting_clinical_approval'); assert.ok(meta.quality.overall >= 80); assert.ok(meta.claim_map.section_sources.overview);
    assert.ok(((await pool.query('SELECT COUNT(*)::int n FROM health_condition_references WHERE condition_id = $1', [testId])).rows[0].n) >= 2);
  });

  test('a finished article is skipped on re-run (idempotent, no duplicate work)', async (t) => {
    if (!dbOk) return t.skip('no database');
    const before = calls.length;
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL); assert.equal(calls.length, before);
  });

  test('retrying selected manual articles leaves unrelated manual records untouched', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    const target = S.ensureRecord(inv());
    S.toManualReview(target, 'source evidence updated');
    const unrelated = S.ensureRecord({ slug: 'zz-unrelated-manual-test', name: 'Unrelated test', category: 'test', condition_id: testId });
    S.toManualReview(unrelated, 'must stay in manual review');
    const result = await pipeline.retryFailed({ manual: true, slugs: [SLUG], concurrency: 1 });
    assert.equal(result.reset, 1);
    assert.equal(result.selected, 1);
    assert.equal(S.getRecord(SLUG).status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL);
    assert.equal(S.getRecord('zz-unrelated-manual-test').status, cfg.STATUS.MANUAL_REVIEW);
  });

  test('resume: a halted run continues from the saved stage without repeating earlier stages', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    script['medical-review'] = () => { throw new llm.QuotaExhausted('daily quota'); };
    await assert.rejects(orch.processArticle(inv()), llm.QuotaExhausted);
    S.resetLedgerForTests(); S.loadLedger(); // simulate a new process
    assert.equal(S.getRecord(SLUG).stages.draft.status, 'passed');
    assert.notEqual(S.getRecord(SLUG).status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL);
    const done = calls.length; script = {};
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL);
    assert.equal(calls.slice(done).includes('research'), false); assert.equal(calls.slice(done).includes('writer'), false);
  });

  test('medical review failure triggers a revision, then passes', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    script['medical-review'] = (_l, n) => (n === 1 ? { verdict: 'revise', issues: [{ severity: 'major', section: 'treatment', problem: 'unsupported claim', fix: 'remove' }], unsupported_claims: [], safety_gaps: [] } : undefined);
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL);
    assert.ok(calls.includes('writer-revise')); assert.equal(calls.filter((c) => c === 'medical-review').length, 2);
  });

  test('three failed reviews go to the manual queue, never silently approved', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    script['medical-review'] = () => ({ verdict: 'revise', issues: [{ severity: 'critical', section: 'treatment', problem: 'harmful claim', fix: 'remove' }] });
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.MANUAL_REVIEW); assert.match(rec.manual_review.reason, /medical review/);
    assert.equal(calls.filter((c) => c === 'medical-review').length, 3);
  });

  test('too few readable sources go to manual review without calling the writer', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh(); fs.rmSync(cfg.PATHS.cache, { recursive: true, force: true });
    sources.setFetcher(async (url) => { if (url.includes('who.int')) throw new Error('HTTP 403'); return PAGE('alpha-only'); });
    const rec = await orch.processArticle(inv());
    sources.setFetcher(async (url) => PAGE(url.includes('nhs') ? 'alpha' : 'omega'));
    assert.equal(rec.status, cfg.STATUS.MANUAL_REVIEW); assert.match(rec.manual_review.reason, /readable authoritative source/);
    assert.equal(calls.includes('writer'), false);
  });

  test('a single readable source triggers a search for a second official page instead of manual review', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh(); fs.rmSync(cfg.PATHS.cache, { recursive: true, force: true }); fs.rmSync(cfg.PATHS.sourceCandidates, { force: true });
    const onTopic = 'Zz pipeline test condition overview and symptoms. '.repeat(60);
    sources.setFetcher(async (url) => { if (url.includes('who.int')) throw new Error('HTTP 403'); if (url.includes('medlineplus')) return onTopic; if (url.includes('cdc.gov')) return 'menu '.repeat(400); return PAGE('alpha-only'); });
    sources.setLister(async () => [{ title: 'Wrong page', url: 'https://www.cdc.gov/menu/' }, { title: 'Test condition', url: 'https://medlineplus.gov/zztest.html' }]);
    try {
      const g = await sources.gatherSources(testId, SLUG, 'Zz pipeline test condition');
      assert.equal(g.sources.length, 2); assert.equal(g.discovered, 1);
      assert.equal(g.sources[1].host, 'medlineplus.gov'); // the menu page on cdc.gov was rejected as off-topic
      const saved = JSON.parse(fs.readFileSync(cfg.PATHS.sourceCandidates, 'utf8'))[SLUG];
      assert.equal(saved.length, 1); assert.match(saved[0].url, /medlineplus/);
    } finally {
      sources.setLister(async () => []); sources.setFetcher(async (url) => PAGE(url.includes('nhs') ? 'alpha' : 'omega'));
      fs.rmSync(cfg.PATHS.sourceCandidates, { force: true });
    }
  });

  test('copied source text is caught by compliance and sent back for rewrite', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh();
    const copied = T.wordsOf(rules.articleText(fakeArticle())).slice(0, 300).join(' ');
    fs.rmSync(cfg.PATHS.cache, { recursive: true, force: true });
    sources.setFetcher(async (url) => (url.includes('nhs') ? `${PAGE('alpha')} ${copied}` : PAGE('omega')));
    script.writer = (_l, n) => (n > 1 ? fakeArticle({ sections: { ...fakeArticle().sections, overview: para(77, 8) } }) : undefined);
    const rec = await orch.processArticle(inv());
    assert.ok(rec.rewrite_cycles >= 1 || rec.status === cfg.STATUS.MANUAL_REVIEW, `status ${rec.status}`);
    assert.notEqual(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL);
    sources.setFetcher(async (url) => PAGE(url.includes('nhs') ? 'alpha' : 'omega'));
  });

  test('a rewrite waiting for the session answer does not use up a rewrite cycle', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh(); fs.rmSync(cfg.PATHS.cache, { recursive: true, force: true });
    const copied = T.wordsOf(rules.articleText(fakeArticle())).slice(0, 300).join(' ');
    sources.setFetcher(async (url) => (url.includes('nhs') ? `${PAGE('alpha')} ${copied}` : PAGE('omega')));
    let pending = 3;
    script['writer-revise'] = () => { if (pending-- > 0) throw new llm.SessionPending('x', 'writer-revise'); return fakeArticle({ sections: { ...fakeArticle().sections, overview: para(91, 8) } }); };
    for (let i = 0; i < 3; i++) await orch.processArticle(inv()); // three runs while the answer is "pending"
    assert.equal(S.getRecord(SLUG).rewrite_cycles, 0); assert.notEqual(S.getRecord(SLUG).status, cfg.STATUS.MANUAL_REVIEW);
    sources.setFetcher(async (url) => PAGE(url.includes('nhs') ? 'alpha' : 'omega'));
  });

  test('integration with the Health Hub: a live article keeps its text, the pipeline output waits as a revision', async (t) => {
    if (!dbOk) return t.skip('no database');
    fresh(); fs.rmSync(cfg.PATHS.cache, { recursive: true, force: true });
    await pool.query(`UPDATE health_conditions SET status = 'published', published_at = NOW() WHERE id = $1`, [testId]);
    await pool.query(`DELETE FROM health_condition_sections WHERE condition_id = $1`, [testId]);
    await pool.query(`INSERT INTO health_condition_sections (condition_id, section_type, title, content, display_order) VALUES ($1,'overview','Overview','Live overview text stays.',1)`, [testId]);
    const rec = await orch.processArticle(inv());
    assert.equal(rec.status, cfg.STATUS.AWAITING_CLINICAL_APPROVAL, JSON.stringify(rec.manual_review));
    const stored = (await pool.query('SELECT content FROM health_condition_sections WHERE condition_id = $1', [testId])).rows;
    assert.equal(stored.length, 1); assert.match(stored[0].content, /Live overview text stays/);
    process.env.HEALTHHUB_SHOW_UNREVIEWED_REVISIONS = 'false';
    try {
      const live = await svc.getConditionBySlug(SLUG);
      assert.equal(live.sections.length, 1); assert.match(live.sections[0].content, /Live overview text stays/);
      assert.ok(!live.showing_unreviewed_revision);
    } finally { delete process.env.HEALTHHUB_SHOW_UNREVIEWED_REVISIONS; }
    const shown = await svc.getConditionBySlug(SLUG);
    assert.equal(shown.showing_unreviewed_revision, true); assert.equal(shown.review_status, 'unreviewed');
    assert.equal(shown.freshness, 'not_reviewed'); assert.ok(shown.sections.some((s) => s.section_type === 'faq'));
    const rev = (await pool.query('SELECT payload, change_summary, status FROM health_content_revisions WHERE condition_id = $1', [testId])).rows[0];
    assert.match(rev.change_summary, /AI content pipeline/); assert.equal(rev.status, 'draft');
    assert.ok(rev.payload.sections.some((s) => s.section_type === 'faq')); assert.equal(rev.payload.review_status, 'unreviewed');
    // A revision started by a person is never replaced.
    await pool.query(`UPDATE health_content_revisions SET change_summary = 'Editor fix' WHERE condition_id = $1`, [testId]);
    const out = await save.saveForReview(inv(), { article: fakeArticle({ short_description: 'A different description for the same test condition here.' }), references: [{ reference_title: 'a', reference_url: URLS[0], access_date: '2026-01-01' }], seo: { seo_title: 'x'.repeat(30), meta_description: 'y'.repeat(100), keywords: [], related_slugs: [] }, qa: { overall: 90, words: 1300, reading_minutes: 7 }, claimMap: {} });
    assert.equal(out.saved, false); assert.match(out.manual, /editor/);
    // An untouched machine draft from the older auto-drafter may be replaced (and is backed up first)...
    const args = { article: fakeArticle({ short_description: 'A different description for the same test condition here.' }), references: [{ reference_title: 'a', reference_url: URLS[0], access_date: '2026-01-01' }], seo: { seo_title: 'x'.repeat(30), meta_description: 'y'.repeat(100), keywords: [], related_slugs: [] }, qa: { overall: 90, words: 1300, reading_minutes: 7 }, claimMap: {} };
    await pool.query(`UPDATE health_content_revisions SET change_summary = 'Drafted automatically after the source page changed', editor_id = NULL, reviewer_id = NULL, status = 'draft', updated_at = created_at WHERE condition_id = $1`, [testId]);
    // ...but not once a person is attached or has edited it.
    await pool.query(`UPDATE health_content_revisions SET editor_id = 7 WHERE condition_id = $1`, [testId]);
    assert.equal((await save.saveForReview(inv(), args)).saved, false);
    await pool.query(`UPDATE health_content_revisions SET editor_id = NULL, updated_at = created_at + interval '1 minute' WHERE condition_id = $1`, [testId]);
    assert.equal((await save.saveForReview(inv(), args)).saved, false);
    await pool.query(`UPDATE health_content_revisions SET updated_at = created_at WHERE condition_id = $1`, [testId]);
    const replaced = await save.saveForReview(inv(), args);
    assert.equal(replaced.saved, true); assert.equal(replaced.superseded_machine_draft, true);
    assert.ok(fs.readdirSync(path.join(cfg.PATHS.root, 'superseded-revisions')).length >= 1);
  });

  test('existing articles are untouched by the migration and still retrievable with search, filters and related', async (t) => {
    if (!dbOk) return t.skip('no database');
    const list = await svc.listConditions({ page: 1, limit: 12 });
    assert.ok(list.items.length > 0); assert.ok(list.pagination.total >= 100);
    const first = await svc.getConditionBySlug(list.items[0].slug);
    assert.ok(first.sections.length >= 2 && first.references.length >= 1);
    const found = await svc.listConditions({ q: first.name.split(" ")[0], page: 1, limit: 5 });
    assert.ok(found.items.length > 0);
    await svc.listRelated(first.slug);
  });
});
