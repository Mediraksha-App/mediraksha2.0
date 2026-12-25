import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { pool } from '../src/config/db.js';
import { recoveryHandler } from '../src/controllers/passwordRecovery.js';
import { sessionIsCurrent } from '../src/utils/passwordResets.js';

// Run against an in-memory database only, never the configured DB_URL.
test('password recovery for accounts sharing an address', async t => {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  t.after(() => db.close());
  t.mock.method(pool, 'query', (sql, args) => db.query(sql, args));
  Object.assign(process.env, {JWT_SECRET:'test-only', RESEND_API_KEY:'fake', RESET_EMAIL_FROM:'test@example.org'});
  let deliveries = 0;
  const codes = {};
  t.mock.method(globalThis, 'fetch', async (_, options) => {
    const { text, to } = JSON.parse(options.body);
    assert.deepEqual(to, ['a@example.org']);
    codes[text.includes('doctor') ? 'doctor' : 'patient'] = text.match(/\d{8}/)[0];
    deliveries++;
    return {ok:true};
  });
  for (const table of ['User','Doctor']) {
    await db.exec(`CREATE TABLE "${table}" (id serial primary key, email text, password text);
      INSERT INTO "${table}" (email,password) VALUES ('A@example.org','old')`);
  }
  async function call(role, code, email = 'a@example.org', password = 'Password42') {
    const res = {statusCode:200, status(n){ this.statusCode=n; return this; }, json(body){this.body=body;}};
    await recoveryHandler(code !== undefined)({body:{role,email,code,password}},res);
    return res;
  }
  const old = {id:1, iat:1};
  const unknown = await call('patient', undefined, 'unknown@example.org');
  assert.equal(deliveries,0);
  assert.deepEqual((await call('patient')).body, unknown.body);
  await call('patient');
  assert.equal(deliveries,1);
  assert.equal((await call('doctor', codes.patient)).statusCode,400);
  assert.equal((await call('patient', codes.patient, undefined, 'short')).statusCode,400);
  const results = await Promise.all([call('patient', codes.patient), call('patient', codes.patient)]);
  assert.deepEqual(results.map(r=>r.statusCode).sort(),[200,400]);
  assert.equal(await sessionIsCurrent({...old,role:'user'}),false);
  assert.equal(await sessionIsCurrent({...old,role:'doctor'}),true);
  assert.equal((await db.query('SELECT password FROM "Doctor"')).rows[0].password,'old');
  await call('doctor');
  const wrong = codes.doctor === '00000000' ? '11111111' : '00000000';
  for(let i=0;i<5;i++) assert.equal((await call('doctor',wrong)).statusCode,400);
  assert.equal((await call('doctor',codes.doctor)).statusCode,400);
  const expire = () => db.exec("UPDATE password_resets SET sent_at=now()-interval '11 minutes'");
  await expire();
  await call('doctor');
  await expire();
  assert.equal((await call('doctor',codes.doctor)).statusCode,400);
  await call('doctor');
  assert.equal((await call('doctor',codes.doctor)).statusCode,200);
  assert.equal((await call('doctor',codes.doctor)).statusCode,400);
  for (const table of ['User','Doctor']) {
    const {rows} = await db.query(`SELECT password FROM "${table}"`);
    assert.ok(await bcrypt.compare('Password42', rows[0].password));
  }
});
