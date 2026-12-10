import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { escapeLike, clampPage, computeFreshness, PUBLIC_STATUSES } from '../src/services/healthhub/healthhubService.js';
import {
  getPipelineDraftPreview, listPipelineDraftPreviews, slugify, validateConditionPayload,
} from '../src/services/healthhub/healthhubAdminService.js';
import { CATEGORIES, CONDITIONS, SOURCES } from '../src/data/healthhubContent.js';

describe('HealthHub query helpers', () => {
  test('escapeLike neutralises wildcard characters', () => {
    assert.equal(escapeLike(String.raw`100%_a\b`), String.raw`100\%\_a\\b`);
  });

  test('clampPage bounds page and limit', () => {
    assert.deepEqual(clampPage('-3', '9999'), { page: 1, limit: 50, offset: 0 });
    assert.deepEqual(clampPage('3', '10'), { page: 3, limit: 10, offset: 20 });
    assert.deepEqual(clampPage(undefined, undefined), { page: 1, limit: 12, offset: 0 });
  });

  test('draft, pending, approved and archived content is never public', () => {
    assert.deepEqual([...PUBLIC_STATUSES].sort(), ['needs_update', 'published']);
  });
});

describe('HealthHub freshness is derived from real review dates', () => {
  const past = new Date(Date.now() - 86400000).toISOString();
  const future = new Date(Date.now() + 86400000 * 30).toISOString();
  test('unreviewed content is never "recently reviewed"', () => {
    assert.equal(computeFreshness({ review_status: 'unreviewed', last_reviewed_at: null, status: 'published' }), 'not_reviewed');
  });
  test('overdue and current reviews', () => {
    assert.equal(computeFreshness({ review_status: 'medically_reviewed', last_reviewed_at: past, next_review_due_at: past, status: 'published' }), 'review_overdue');
    assert.equal(computeFreshness({ review_status: 'medically_reviewed', last_reviewed_at: past, next_review_due_at: future, status: 'published' }), 'recently_reviewed');
  });
  test('needs_update flags an update', () => {
    assert.equal(computeFreshness({ review_status: 'medically_reviewed', last_reviewed_at: past, status: 'needs_update' }), 'update_available');
  });
});

describe('HealthHub admin validation', () => {
  const valid = { name: 'Test', short_description: 'A short description.', category_id: 1 };
  test('accepts a valid payload', () => assert.deepEqual(validateConditionPayload(valid), []));
  test('rejects missing required fields', () => assert.ok(validateConditionPayload({}).length >= 3));
  test('rejects non-http reference URLs (no javascript: links)', () => {
    const errs = validateConditionPayload({ ...valid, references: [{ reference_title: 't', reference_url: 'javascript:alert(1)' }] });
    assert.ok(errs.some((e) => /reference_url/.test(e)));
  });
  test('rejects unknown and duplicate section types', () => {
    assert.ok(validateConditionPayload({ ...valid, sections: [{ section_type: 'bogus', content: 'x' }] }).length);
    assert.ok(validateConditionPayload({ ...valid, sections: [{ section_type: 'overview', content: 'x' }, { section_type: 'overview', content: 'y' }] }).length);
  });
  test('partial updates only validate supplied fields', () => {
    assert.deepEqual(validateConditionPayload({ featured: true }, { partial: true }), []);
  });
  test('slugify', () => assert.equal(slugify('Hypertension (High Blood Pressure)'), 'hypertension-high-blood-pressure'));
});

describe('HealthHub clinical-review previews', () => {
  test('listing is restricted to the clinical-approval pipeline status', async () => {
    const calls = [];
    const db = {
      query: async (sql, params) => {
        calls.push({ sql, params });
        return sql.startsWith('SELECT COUNT') ? { rows: [{ total: 1 }] } : { rows: [{ id: 7, slug: 'example' }] };
      },
    };
    const result = await listPipelineDraftPreviews({ q: 'a%_', page: 2, limit: 5 }, db);
    assert.match(calls[0].sql, /m\.pipeline_status = 'awaiting_clinical_approval'/);
    assert.match(calls[1].sql, /m\.pipeline_status = 'awaiting_clinical_approval'/);
    assert.deepEqual(calls[0].params, ['%a\\%\\_%', 5, 5]);
    assert.deepEqual(result.items, [{ id: 7, slug: 'example' }]);
    assert.equal(result.pagination.total, 1);
  });

  test('detail only resolves pipeline drafts and previews the pending revision, not published text', async () => {
    const pendingPayload = {
      name: 'Pending title',
      short_description: 'Pending description for reviewer preview.',
      review_status: 'unreviewed',
      sections: [{ section_type: 'overview', title: 'Overview', content: 'Pending draft text.' }],
      aliases: ['Pending alias'],
      references: [{ reference_title: 'Source', reference_url: 'https://example.org' }],
    };
    const condition = {
      id: 7, slug: 'example', name: 'Published title', short_description: 'Published text stays live.',
      status: 'published', review_status: 'unreviewed', content_version: 3, updated_at: '2025-01-01',
    };
    const db = {
      query: async (sql) => {
        if (sql.includes('FROM health_conditions c') && sql.includes('health_article_meta')) {
          return { rows: [{
            id: 7, category_name: 'General', pipeline_status: 'awaiting_clinical_approval',
            pipeline_run_at: '2025-01-02', quality: { overall: 91 }, claim_map: {},
          }] };
        }
        if (sql === 'SELECT * FROM health_conditions WHERE id = $1') return { rows: [condition] };
        if (sql.includes('health_condition_sections')) return { rows: [] };
        if (sql.includes('health_condition_aliases')) return { rows: [] };
        if (sql.includes('health_condition_references')) return { rows: [] };
        if (sql.includes('health_related_conditions')) return { rows: [] };
        if (sql.includes('health_content_revisions')) {
          return { rows: [{ payload: pendingPayload, change_summary: 'AI content pipeline draft', status: 'draft' }] };
        }
        throw new Error(`Unexpected query: ${sql}`);
      },
    };
    const result = await getPipelineDraftPreview('example', db);
    assert.equal(result.publication_status, 'published');
    assert.equal(result.draft_type, 'pending_revision');
    assert.equal(result.article.short_description, pendingPayload.short_description);
    assert.equal(result.article.sections[0].content, 'Pending draft text.');
    assert.equal(result.quality_score, 91);
  });

  test('detail does not return articles outside the clinical-approval queue', async () => {
    const db = { query: async (sql) => {
      assert.match(sql, /m\.pipeline_status = 'awaiting_clinical_approval'/);
      return { rows: [] };
    } };
    assert.equal(await getPipelineDraftPreview('not-in-queue', db), null);
  });
});

describe('HealthHub seed content integrity', () => {
  const catSlugs = new Set(CATEGORIES.map((c) => c.slug));
  const condSlugs = new Set(CONDITIONS.map((c) => c.slug));
  const sourceNames = new Set(SOURCES.map((s) => s.name));

  test('every condition has a valid category, overview, references and unique slug', () => {
    assert.equal(condSlugs.size, CONDITIONS.length);
    for (const c of CONDITIONS) {
      assert.ok(catSlugs.has(c.category), `${c.slug}: bad category`);
      assert.ok(c.sections.overview, `${c.slug}: missing overview`);
      assert.ok(c.refs.length >= 1, `${c.slug}: no references`);
      for (const [src, , url] of c.refs) {
        assert.ok(sourceNames.has(src), `${c.slug}: unknown source`);
        assert.match(url, /^https:\/\//);
      }
    }
  });

  test('related conditions point to existing conditions', () => {
    for (const c of CONDITIONS) for (const [slug] of c.related) assert.ok(condSlugs.has(slug), `${c.slug} -> ${slug}`);
  });

  test('no source is pre-approved for reuse', () => {
    for (const s of SOURCES) assert.notEqual(s.commercial_reuse, 'allowed');
  });
});

describe('HealthHub source monitoring (Phase 3)', () => {
  test('page fingerprint ignores markup, scripts and whitespace but sees real text changes', async () => {
    const { normaliseText, fingerprint } = await import('../src/services/healthhub/healthhubMonitorService.js');
    const a = '<html><head><script>x=1</script></head><body><p>Take   care of <b>your</b> health. Visit a doctor.</p><!-- c --></body></html>';
    const b = '<body>\n<p>Take care of your health.   Visit a doctor.</p>\n<script>x=2</script></body>';
    const c = '<body><p>Take care of your health. Visit a doctor soon.</p></body>';
    assert.equal(fingerprint(normaliseText(a)), fingerprint(normaliseText(b)));
    assert.notEqual(fingerprint(normaliseText(a)), fingerprint(normaliseText(c)));
  });

  test('monitor refuses private, loopback, credentialed and non-http addresses', async () => {
    const { assertPublicUrl } = await import('../src/services/healthhub/healthhubMonitorService.js');
    for (const u of ['http://127.0.0.1/', 'http://10.1.2.3/', 'http://169.254.169.254/', 'http://[::1]/', 'http://192.168.0.1/', 'file:///etc/passwd', 'http://u:p@8.8.8.8/', 'not a url']) {
      await assert.rejects(() => assertPublicUrl(u), u);
    }
    assert.ok(await assertPublicUrl('https://8.8.8.8/'));
  });
});

describe('HealthHub advanced search (Phase 4)', () => {
  test('typo-tolerant matching finds names and aliases, counting a swap as one typo', async () => {
    const { editDistance, fuzzyMatch } = await import('../src/services/healthhub/healthhubSearch.js');
    assert.equal(editDistance('asthma', 'asthama'), 1);
    assert.equal(editDistance('diabetes', 'diabtes'), 1);
    const idx = [{ id: 1, labels: ['Type 2 Diabetes', 'sugar'] }, { id: 2, labels: ['Asthma'] }, { id: 3, labels: ['Anaemia', 'anemia'] }];
    assert.equal(fuzzyMatch('diabtes', idx)[0].id, 1);
    assert.equal(fuzzyMatch('asthama', idx)[0].id, 2);
    assert.equal(fuzzyMatch('anemea', idx)[0].id, 3);
    assert.deepEqual(fuzzyMatch('zzzzzz', idx), []);
    assert.deepEqual(fuzzyMatch('ab', idx), []);
  });

  test('common names widen a search without inventing links', async () => {
    const { expandQuery } = await import('../src/services/healthhub/healthhubSearch.js');
    assert.deepEqual(expandQuery('Heart Attack'), ['coronary artery disease']);
    assert.deepEqual(expandQuery('xyz'), []);
  });
});

describe('HealthHub assistant safety (Phase 4)', () => {
  test('emergency wording is detected before any model call', async () => {
    const { isEmergency } = await import('../src/services/healthhub/healthhubAskService.js');
    for (const q of ['I have chest pain', "I can't breathe", 'thinking of suicide', 'he is unconscious', 'coughing up blood']) assert.ok(isEmergency(q), q);
    for (const q of ['What is asthma?', 'How is diabetes diagnosed?']) assert.ok(!isEmergency(q), q);
  });

  test('answers must cite a real source and must not diagnose or dose', async () => {
    const { validateAnswer } = await import('../src/services/healthhub/healthhubAskService.js');
    const a = (o) => JSON.stringify({ insufficient: false, citations: [1], ...o });
    assert.ok(validateAnswer(a({ answer: 'Asthma narrows the airways. You have to see a doctor if it worsens.' }), 2));
    assert.equal(validateAnswer(a({ answer: 'Asthma narrows the airways.', citations: [] }), 2), null);
    assert.equal(validateAnswer(a({ answer: 'Asthma narrows the airways.', citations: [5] }), 2), null);
    assert.equal(validateAnswer(a({ answer: 'You probably have asthma.' }), 2), null);
    assert.equal(validateAnswer(a({ answer: 'Take 200 mg twice daily.' }), 2), null);
    assert.equal(validateAnswer('not json', 2), null);
    assert.equal(validateAnswer(JSON.stringify({ answer: 'Not covered.', insufficient: true, citations: [] }), 2).insufficient, true);
  });
});

describe('HealthHub discovery and drafting safety (Phase 5)', async () => {
  const { parseNhsList, parseMedlineTopics, normName, normUrl } = await import('../src/services/healthhub/healthhubCatalogService.js');
  const { validateDraft, sharedRun } = await import('../src/services/healthhub/healthhubDraftService.js');

  test('parseNhsList reads condition links once, ignoring navigation', () => {
    const html = '<a href="/conditions/asthma/">Asthma</a><a href="/conditions/asthma/">Asthma</a><a href="/mental-health/conditions/ocd/">OCD</a><a href="/conditions/">Conditions</a><a href="/about/">About</a>';
    const out = parseNhsList(html);
    assert.deepEqual(out.map((t) => t.url), ['https://www.nhs.uk/conditions/asthma/', 'https://www.nhs.uk/mental-health/conditions/ocd/']);
    assert.equal(out[0].source_key, 'nhs');
  });

  test('parseMedlineTopics keeps English condition topics only', () => {
    const xml = '<x><health-topic title="Asthma" url="https://medlineplus.gov/asthma.html" language="English"><also-called>Reactive airway</also-called><group id="1">Lungs and Breathing</group></health-topic>'
      + '<health-topic title="Asma" url="https://medlineplus.gov/spanish/asthma.html" language="Spanish"><group id="1">Lungs and Breathing</group></health-topic>'
      + '<health-topic title="Exercise" url="https://medlineplus.gov/exercise.html" language="English"><group id="2">Food and Nutrition</group></health-topic></x>';
    const out = parseMedlineTopics(xml);
    assert.equal(out.length, 1);
    assert.equal(out[0].title, 'Asthma');
    assert.deepEqual(out[0].aliases, ['Reactive airway']);
  });

  test('name and URL normalisation make matching tolerant', () => {
    assert.equal(normName("Crohn's Disease (IBD)"), normName('crohn s disease'));
    assert.equal(normUrl('https://www.nhs.uk/conditions/asthma/?x=1#top'), normUrl('http://nhs.uk/conditions/asthma'));
  });

  const good = () => ({
    name: 'Example', short_description: 'A short plain summary of the condition for readers.', category: 'skin', aliases: [],
    sections: { overview: 'Plain overview in our own words.', symptoms: 'Redness and itching on the skin.', treatment: 'A doctor can advise on treatment options.' },
  });
  test('validateDraft accepts a clean draft and non-conditions', () => {
    assert.equal(validateDraft(good(), 'completely different source text about something else entirely here'), null);
    assert.equal(validateDraft({ is_condition: false }, ''), null);
  });
  test('validateDraft rejects doses, hotlines, links, bad categories and thin drafts', () => {
    const t = (mut) => { const d = good(); mut(d); return validateDraft(d, 'unrelated'); };
    assert.ok(t((d) => { d.sections.treatment = 'Take 500 mg daily.'; }));
    assert.ok(t((d) => { d.sections.overview = 'Call 999 now.'; }));
    assert.ok(t((d) => { d.sections.overview = 'See your GP.'; }));
    assert.ok(t((d) => { d.sections.overview = 'See https://example.com'; }));
    assert.ok(t((d) => { d.category = 'made-up'; }));
    assert.ok(t((d) => { delete d.sections.overview; }));
    assert.ok(t((d) => { d.sections = { overview: 'x' }; }));
  });
  test('validateDraft rejects text copied from the source (8-word run)', () => {
    const src = 'this long sentence is copied straight from the original page word for word';
    const d = good(); d.sections.overview = `Intro. ${src}.`;
    assert.ok(validateDraft(d, src));
    assert.equal(sharedRun('totally original wording here', src), null);
  });
});

describe('HealthHub drafting provider (Gemini)', async () => {
  const http = await import('node:http');
  const { generate, draftProvider, RateLimited } = await import('../src/services/healthhub/healthhubDraftService.js');
  const draft = { is_condition: true, name: 'Example', short_description: 'A short plain summary of the condition for readers.', category: 'skin', aliases: [],
    sections: { overview: 'Plain overview in our own words.', symptoms: 'Redness and itching on the skin.', treatment: 'A doctor can advise on treatment options.' } };
  const serve = (status, payload) => new Promise((resolve) => {
    const seen = {};
    const srv = http.createServer((req, res) => {
      let b = ''; req.on('data', (c) => { b += c; });
      req.on('end', () => { seen.path = req.url; seen.key = req.headers['x-goog-api-key']; seen.body = JSON.parse(b); res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(payload)); });
    }).listen(0, () => resolve({ srv, seen, url: `http://127.0.0.1:${srv.address().port}/v1beta` }));
  });
  const withEnv = async (env, fn) => {
    const old = { ...process.env }; Object.assign(process.env, env);
    try { return await fn(); } finally { for (const k of Object.keys(env)) { if (k in old) process.env[k] = old[k]; else delete process.env[k]; } }
  };

  test('provider is picked from the keys, Gemini first', () => withEnv({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a' }, () => {
    assert.equal(draftProvider(), 'gemini');
    process.env.HEALTHHUB_DRAFT_PROVIDER = 'anthropic'; assert.equal(draftProvider(), 'anthropic'); delete process.env.HEALTHHUB_DRAFT_PROVIDER;
  }));

  test('generate calls Gemini with the key header and JSON mode and parses the answer', async () => {
    const s = await serve(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(draft) }] } }] });
    try {
      const out = await withEnv({ GEMINI_API_KEY: 'test-key', HEALTHHUB_GEMINI_URL: s.url, HEALTHHUB_DRAFT_PROVIDER: 'gemini' }, () => generate('Example', 'unrelated source words that share nothing with the draft output at all'));
      assert.equal(out.draft.name, 'Example');
      assert.equal(s.seen.key, 'test-key');
      assert.match(s.seen.path, /gemini-2\.5-flash:generateContent$/);
      assert.equal(s.seen.body.generationConfig.responseMimeType, 'application/json');
    } finally { s.srv.close(); }
  });

  test('a 429 from the provider is a rate limit, not a failed draft', async () => {
    const s = await serve(429, {});
    try {
      await assert.rejects(withEnv({ GEMINI_API_KEY: 'k', HEALTHHUB_GEMINI_URL: s.url, HEALTHHUB_DRAFT_PROVIDER: 'gemini' }, () => generate('Example', 'x')), RateLimited);
    } finally { s.srv.close(); }
  });
});

describe('HealthHub WHO discovery and Indian links', async () => {
  const { parseWhoList } = await import('../src/services/healthhub/healthhubCatalogService.js');
  const { INDIA_LINKS } = await import('../src/services/healthhub/healthhubSetup.js');
  test('parseWhoList reads each fact sheet once with its title and link', () => {
    const html = '<p><a href="/news-room/fact-sheets/detail/chikungunya">Chikungunya</a></p><p><a href="/news-room/fact-sheets/detail/chikungunya">Chikungunya</a></p><a href="/news-room/fact-sheets/detail/hepatitis-b">Hepatitis B</a><a href="/news-room/fact-sheets">All</a>';
    const out = parseWhoList(html);
    assert.deepEqual(out.map((t) => t.url), ['https://www.who.int/news-room/fact-sheets/detail/chikungunya', 'https://www.who.int/news-room/fact-sheets/detail/hepatitis-b']);
    assert.equal(out[0].source_key, 'who');
  });
  test('Indian reference links are https government pages with unique slugs', () => {
    assert.ok(INDIA_LINKS.length >= 9);
    assert.equal(new Set(INDIA_LINKS.map((l) => l[0] + l[2])).size, INDIA_LINKS.length);
    assert.ok(INDIA_LINKS.every(([, title, url]) => title && /^https:\/\/[a-z.]+\.gov\.in\//.test(url)));
  });
});
