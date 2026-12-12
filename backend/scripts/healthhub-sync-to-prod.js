// Copies the Health Hub content from the local database (DB_URL) to production (PROD_DB_URL).
//
//   node scripts/healthhub-sync-to-prod.js           dry run: compares the two, writes nothing
//   node scripts/healthhub-sync-to-prod.js --apply   backs up production, then replaces its Health Hub content
//
// Stop the production app before --apply and start it again afterwards: article ids can change.
//
// Users' saved articles and recently viewed articles stay: they are production data, re-linked by article address.
// The replace is one transaction, so an error before the final commit leaves production's content as it was.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(BACKEND, '.env'), quiet: true });

const APPLY = process.argv.includes('--apply');
// Parents before children. Bookmarks and recently viewed are handled separately.
const TABLES = [
  'health_categories', 'health_sources', 'health_conditions', 'health_condition_sections', 'health_condition_aliases',
  'health_condition_references', 'health_related_conditions', 'health_article_meta', 'health_condition_translations',
  'health_content_versions', 'health_content_revisions', 'health_content_audit_logs', 'health_content_review_tasks',
  'health_source_catalog', 'health_source_update_checks',
];
const USER_TABLES = ['health_bookmarks', 'health_recently_viewed'];
const BATCH = 500;

const isLocal = (u) => ['localhost', '127.0.0.1'].includes(new URL(u).hostname);
const where = (u) => { const x = new URL(u); return `${x.hostname}:${x.port || 5432}${x.pathname}`; };

const connect = async (url) => {
  const u = new URL(url);
  u.searchParams.delete('sslmode'); // hosted databases use their own certificate authority
  const client = new pg.Client({ connectionString: u.toString(), ssl: isLocal(url) ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 20000 });
  await client.connect();
  await client.query('SET statement_timeout = 0');
  return client;
};

const columns = async (db, table) => (await db.query(
  "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND is_generated = 'NEVER' ORDER BY ordinal_position", [table],
)).rows.map((r) => r.column_name);
const count = async (db, table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

const backup = (url) => {
  const u = new URL(url);
  const dir = path.resolve(BACKEND, '../../db-backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `prod-before-sync-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
  const exe = process.env.PG_DUMP || (process.platform === 'win32' ? 'C:/Program Files/PostgreSQL/18/bin/pg_dump.exe' : 'pg_dump');
  const r = spawnSync(exe, ['-Fc', '-t', 'public.health_*', '-f', file], {
    encoding: 'utf8',
    env: {
      ...process.env, PGHOST: u.hostname, PGPORT: u.port || '5432', PGUSER: decodeURIComponent(u.username),
      PGPASSWORD: decodeURIComponent(u.password), PGDATABASE: u.pathname.slice(1), PGSSLMODE: isLocal(url) ? 'disable' : 'require',
    },
  });
  if (r.status !== 0) throw new Error(`backup failed, nothing was changed: ${r.stderr || r.error?.message}`);
  return file;
};

// What would change, and what exists only in production (returned so --apply can refuse to discard it).
const report = async (src, dst) => {
  console.log('table'.padEnd(32), 'local'.padStart(7), 'prod'.padStart(7));
  for (const t of TABLES) console.log(t.padEnd(32), String(await count(src, t)).padStart(7), String(await count(dst, t)).padStart(7));
  for (const t of USER_TABLES) console.log(t.padEnd(32), '  (kept)', String(await count(dst, t)).padStart(7));

  // Each server reads its own timestamps in its own time zone; identical text means the row was copied as is.
  const q = `SELECT slug, review_status, reviewed_by, last_reviewed_at::text AS reviewed_at, updated_at::text AS updated_at,
                    extract(epoch FROM updated_at::timestamptz)::float8 AS at FROM health_conditions`;
  const local = new Map((await src.query(q)).rows.map((r) => [r.slug, r]));
  const prod = (await dst.query(q)).rows;
  const key = (r) => `${r.review_status}|${r.reviewed_by}|${r.reviewed_at}`;
  const onlyProd = prod.filter((r) => !local.has(r.slug)).map((r) => r.slug);
  const reviews = prod.filter((r) => r.review_status !== 'unreviewed' && local.has(r.slug) && key(r) !== key(local.get(r.slug))).map((r) => r.slug);
  const newer = prod.filter((r) => local.has(r.slug) && r.updated_at !== local.get(r.slug).updated_at && r.at > local.get(r.slug).at).map((r) => r.slug);

  const actions = `SELECT a.action || ' ' || coalesce(c.slug, '-') || ' ' || a.created_at::text AS k
                     FROM health_content_audit_logs a LEFT JOIN health_conditions c ON c.id = a.condition_id`;
  const known = new Set((await src.query(actions)).rows.map((r) => r.k));
  const work = (await dst.query(actions)).rows.map((r) => r.k).filter((k) => !known.has(k));
  const translations = Math.max(0, (await count(dst, 'health_condition_translations')) - (await count(src, 'health_condition_translations')));
  const saved = (await dst.query(
    'SELECT c.slug FROM health_bookmarks b JOIN health_conditions c ON c.id = b.condition_id',
  )).rows.filter((r) => !local.has(r.slug)).length;

  const found = [
    ['Articles only in production (would be REMOVED)', onlyProd],
    ['Articles reviewed in production but not the same way locally (review would be LOST)', reviews],
    ['Articles changed in production more recently than locally (would be OVERWRITTEN)', newer],
    ['Editorial or automatic actions recorded only in production (would be LOST)', work],
    ['Translations only in production (would be LOST)', Array(translations).fill('translation')],
    ['Saved articles that would be dropped because the article is removed', Array(saved).fill('bookmark')],
  ];
  for (const [title, list] of found) console.log(`\n${title}: ${list.length}${list.length ? `\n  ${list.slice(0, 20).join(', ')}` : ''}`);
  return found.filter(([, list]) => list.length).length;
};

const main = async () => {
  const from = process.env.DB_URL;
  const to = process.env.PROD_DB_URL;
  if (!from || !to) throw new Error('DB_URL and PROD_DB_URL must both be set in backend/.env');
  if (!isLocal(from)) throw new Error('DB_URL must be your local database');
  if (where(from) === where(to)) throw new Error('PROD_DB_URL points at the same database as DB_URL');
  console.log(`from  ${where(from)}\nto    ${where(to)}\nmode  ${APPLY ? 'APPLY' : 'dry run (nothing is written)'}\n`);

  const src = await connect(from);
  const dst = await connect(to);
  try {
    await src.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');

    // 1. Production must already have the current schema (the deployed backend creates it on start).
    const cols = {};
    const problems = [];
    for (const t of [...TABLES, ...USER_TABLES]) {
      const a = await columns(src, t);
      const b = await columns(dst, t);
      if (!b.length) problems.push(`production has no table ${t}`);
      else for (const c of a) if (!b.includes(c)) problems.push(`production ${t} has no column ${c}`);
      cols[t] = a;
    }
    if (problems.length) throw new Error(`deploy the code first, then run this again:\n  ${problems.join('\n  ')}`);

    if (!APPLY) {
      await report(src, dst);
      console.log('\nDry run only. If the lists above are acceptable, stop the production app and run again with --apply.');
      return;
    }

    // 2. Replace, in one transaction. The checks and the backup run after locking, so nothing can slip in between.
    await dst.query('BEGIN');
    try {
      await dst.query("SET LOCAL lock_timeout = '30s'");
      await dst.query(`LOCK TABLE ${[...TABLES, ...USER_TABLES].join(', ')} IN EXCLUSIVE MODE`);

      if (await report(src, dst) && !process.argv.includes('--discard-production-changes')) {
        throw new Error('Production has things your local database does not (listed above). Nothing was changed.\n'
          + 'If you are sure they can be discarded, run again with --apply --discard-production-changes.');
      }
      console.log(`\nBackup: ${backup(to)}\n`);

      const kept = {};
      for (const t of USER_TABLES) {
        kept[t] = (await dst.query(
          `SELECT coalesce(json_agg(x), '[]')::text AS j FROM (SELECT u.*, c.slug AS keep_slug FROM ${t} u JOIN health_conditions c ON c.id = u.condition_id) x`,
        )).rows[0].j;
      }

      for (const t of [...TABLES].reverse()) await dst.query(`DELETE FROM ${t}`);

      for (const t of TABLES) {
        const list = cols[t].map((c) => `"${c}"`).join(', ');
        // Categories reference each other, so they must go in as one statement.
        const size = t === 'health_categories' ? 100000 : BATCH;
        for (let offset = 0; ; offset += size) {
          const { rows: [r] } = await src.query(`SELECT json_agg(x)::text AS j, count(*)::int AS n FROM (SELECT * FROM ${t} ORDER BY ctid LIMIT ${size} OFFSET ${offset}) x`);
          if (!r.n) break;
          await dst.query(`INSERT INTO ${t} (${list}) OVERRIDING SYSTEM VALUE SELECT ${list} FROM json_populate_recordset(NULL::${t}, $1::json)`, [r.j]);
          if (r.n < size) break;
        }
        if (cols[t].includes('id')) {
          // Sequences only move forward, so a removed article's id is never handed out again.
          await dst.query(`SELECT setval(s, greatest(coalesce((SELECT max(id) FROM ${t}), 1), nextval(s))) FROM (SELECT pg_get_serial_sequence($1, 'id')::regclass AS s) q WHERE s IS NOT NULL`, [t]);
        }
        const [want, got] = [await count(src, t), await count(dst, t)];
        if (want !== got) throw new Error(`${t}: copied ${got} rows, expected ${want}`);
        console.log(`copied ${t}: ${got}`);
      }

      // Numeric "who did it" ids are local user accounts and would point at the wrong person in production.
      const ids = await dst.query(
        `SELECT table_name, column_name FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = ANY($1) AND data_type = 'integer' AND is_nullable = 'YES'
            AND column_name IN ('actor_id', 'editor_id', 'reviewer_id', 'created_by', 'resolved_by', 'reviewed_by', 'translated_by')`, [TABLES],
      );
      for (const { table_name: t, column_name: c } of ids.rows) await dst.query(`UPDATE ${t} SET "${c}" = NULL WHERE "${c}" IS NOT NULL`);

      for (const t of USER_TABLES) {
        const list = cols[t].filter((c) => c !== 'id' && c !== 'condition_id').map((c) => `"${c}"`);
        const r = await dst.query(
          `INSERT INTO ${t} (${[...list, 'condition_id'].join(', ')})
           SELECT ${[...list.map((c) => `p.${c}`), 'c.id'].join(', ')}
             FROM json_array_elements($1::json) AS e(v)
             CROSS JOIN LATERAL json_populate_record(NULL::${t}, e.v) AS p
             JOIN health_conditions c ON c.slug = e.v->>'keep_slug'
           ON CONFLICT DO NOTHING`, [kept[t]],
        );
        console.log(`kept ${t}: ${r.rowCount} of ${JSON.parse(kept[t]).length}`);
      }

      try {
        await dst.query('COMMIT');
      } catch (e) {
        throw new Error(`the final commit failed (${e.message}). Run the dry run to see which content production has before retrying.`);
      }
    } catch (e) {
      await dst.query('ROLLBACK').catch(() => {});
      throw e;
    }
    console.log('\nDone. Production now has the same Health Hub content as your local database. Start the production app again.');
  } finally {
    await src.end().catch(() => {});
    await dst.end().catch(() => {});
  }
};

main().catch((e) => { console.error(`\n${e.message}`); process.exit(1); });
