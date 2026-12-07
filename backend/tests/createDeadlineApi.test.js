import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import deadlineRoutes from '../src/routes/deadlineRoutes.js';

// Start a small test server with the real deadline routes on a free port.
let server;
let baseUrl;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/deadlines', deadlineRoutes);
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/deadlines`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const validDeadline = {
  moduleId: 'CS3202',
  title: 'Group Project – System Design',
  type: 'Project',
  complexity: 'High',
  date: '2026-11-18'
};

function post(body) {
  return fetch(baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('valid deadline is created with status 201', async () => {
  const response = await post(validDeadline);
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.deadline.moduleId, 'CS3202');
  assert.equal(body.deadline.time, '23:59');
  assert.match(body.deadline.id, /^d-/);
});

test('created deadline appears in the list afterwards', async () => {
  const created = await (await post({ ...validDeadline, title: 'List check' })).json();
  const list = await (await fetch(`${baseUrl}?moduleId=CS3202`)).json();

  assert.ok(list.deadlines.some((d) => d.id === created.deadline.id));
});

test('impossible date (2026-02-30) is rejected with 400', async () => {
  const response = await post({ ...validDeadline, date: '2026-02-30' });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.ok(body.details.some((d) => d.field === 'date'));
});

test('wrong date format (18/11/2026) is rejected with 400', async () => {
  const response = await post({ ...validDeadline, date: '18/11/2026' });
  assert.equal(response.status, 400);
});

test('missing title is rejected with 400', async () => {
  const { title, ...withoutTitle } = validDeadline;
  const response = await post(withoutTitle);
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.ok(body.details.some((d) => d.field === 'title'));
});

test('unknown module is rejected with 400', async () => {
  const response = await post({ ...validDeadline, moduleId: 'XX9999' });
  assert.equal(response.status, 400);
});

test('rejected deadline is not saved', async () => {
  const before = (await (await fetch(baseUrl)).json()).count;
  await post({ ...validDeadline, date: '2026-13-01' });
  const afterCount = (await (await fetch(baseUrl)).json()).count;

  assert.equal(afterCount, before);
});
