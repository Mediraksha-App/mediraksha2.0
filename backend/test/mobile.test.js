import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../src/config/db.js';
import { initializeMobile, mobileSchema } from '../src/db/mobile.js';
import authVerify, { userVerify, doctorVerify } from '../src/middlewares/authVerify.js';
import user from '../src/routes/userRoutes.js';
import doctor from '../src/routes/doctorRoutes.js';
import emergency from '../src/routes/emergencyRoutes.js';
import disease from '../src/routes/diseaseRoutes.js';
import mobile from '../src/routes/mobileRoutes.js';

test('mobile routes extend the shared schema and preserve web access', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const base = readFileSync(new URL('../../init.sql', import.meta.url), 'utf8');
  await db.exec(base.slice(0, base.indexOf('CREATE TABLE IF NOT EXISTS "Reviews"')));
  await db.exec(`
    INSERT INTO "User" (name,email,password) VALUES ('Patient','p@example.org','test');
    INSERT INTO "Doctor" (name,email,password) VALUES ('Smith','d@example.org','test');
    INSERT INTO "Disease" (code,name) VALUES (100,'Existing');
    INSERT INTO "Slot" ("doctorId","bookingDate","slotTime") VALUES (1,current_date+1,'12:00');
  `);
  const query = (sql, args) => sql.startsWith('SELECT pg_advisory') ? db.exec(sql) : db.query(sql,args);
  t.mock.method(pool, 'query', query);
  t.mock.method(pool, 'connect', async () => ({query, release() {}}));
  process.env.JWT_SECRET = 'isolated-test-key';
  const app = express();
  app.use(express.json());
  app.use('/user', authVerify, userVerify, user);
  app.use('/doctor', authVerify, doctorVerify, doctor);
  app.use('/emergency', mobileSchema, emergency);
  app.use('/disease', mobileSchema, disease);
  app.use(mobile);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  async function request(path, role = 'user', body, status = 200, method, web = false) {
    const token = jwt.sign({role, id:1}, process.env.JWT_SECRET);
    const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { 'Content-Type':'application/json', Authorization:'Bearer ' + token,
        ...(web ? {Origin:'https://web.example.org'} : {}) },
      body: JSON.stringify(body)
    });
    const text = await response.text();
    assert.equal(response.status, status, path + ' ' + text.slice(0,150));
    return JSON.parse(text);
  }
  await request('/user/info/detail','user',undefined,200,'GET',true);
  await initializeMobile();
  await db.exec(readFileSync(new URL('../src/db/mobile.sql', import.meta.url),'utf8'));
  assert.equal((await db.query('SELECT name FROM "Disease"')).rows[0].name, 'Existing');
  await request('/disease/all');
  await request('/doctor/opd/queue','user',undefined,403);
  await request('/doctor/opd/queue','doctor');
  await request('/doctor/shifts','doctor');
  await request('/doctor/leaves','doctor');
  await request('/doctor/slot/all','doctor');
  await request('/user/doctor/all?q=Smith');
  await request('/user/doctor/search/Smith');
  await request('/user/meetings/slot/1');
  await request('/user/meetings/book','user',{doctorId:1,slotId:1,reasonOfAppointment:'Test'},201);
  await request('/user/meetings/all');
  await request('/doctor/meetings/all','doctor');
  await request('/user/meetings/1/live-status');
  await request('/user/push-token','user',{expoPushToken:'test'});
  await request('/user/meetings/all','user',undefined,200,'GET',true);
  await db.exec('UPDATE "Appointment" SET "appointmentDate"=current_date, status=\'confirmed\'');
  const queue = await request('/doctor/opd/queue', 'doctor');
  assert.equal(queue.data.remainingQueue[0].patientName, 'Patient');
  const stream = await fetch('http://127.0.0.1:' + server.address().port + '/user/doctor/1/live-queue', {
    headers: { Authorization:'Bearer ' + jwt.sign({role:'user',id:1},process.env.JWT_SECRET) },
    signal: AbortSignal.timeout(3000)
  });
  const reader = stream.body.getReader();
  const event = new TextDecoder().decode((await reader.read()).value);
  await reader.cancel();
  const status = JSON.parse(event.slice(6));
  assert.equal(status.remainingCount, 1);
  assert.ok(!('queue' in status) && !('remainingQueue' in status));
  assert.doesNotMatch(event, /Patient|reasonOfAppointment|userId/);
  await request('/doctor/opd/next','doctor',{});
  await request('/messages');
  await request('/activities');
  await request('/analyze-report','user',{reportId:1},404);
  await request('/doctor/userreport/1','doctor',undefined,404);
  await request('/diagnoses');
  await request('/emergency/create','user',{latitude:1,longitude:1},201);
  assert.equal((await request('/emergency/my','doctor')).data.length,0);
  assert.equal((await request('/emergency/my')).data.length,1);
});
