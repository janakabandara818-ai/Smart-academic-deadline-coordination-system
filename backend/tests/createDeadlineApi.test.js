import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { findAllDeadlines } from '../src/repositories/deadlineRepository.js';

let server;
let baseUrl;

before(async () => {
  process.env.PORT = '0';
  server = (await import('../src/app.js')).server;
  if (!server.listening) await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api/deadlines`;
}, { timeout: 5000 });

after(async () => {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

const validDeadline = {
  moduleId: 'CS3202',
  title: 'Group Project – System Design',
  type: 'Project',
  complexity: 'High',
  date: '2026-11-18'
};

function postJson(body) {
  return fetch(baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });
}

function post(body) {
  return postJson(JSON.stringify(body));
}

async function getDeadlines() {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  return response.json();
}

async function assertRejected(request, status, expected) {
  const repositoryBefore = structuredClone(findAllDeadlines());
  const listBefore = await getDeadlines();
  const response = await request();

  assert.equal(response.status, status);
  assert.deepEqual(await response.json(), expected);
  assert.deepEqual(findAllDeadlines(), repositoryBefore);
  assert.deepEqual(await getDeadlines(), listBefore);
}

function invalidField(field, message) {
  return { error: 'Invalid deadline data', details: [{ field, message }] };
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

for (const [label, input, expected] of [
  ['omitted', {}, ''],
  ['empty', { description: '' }, ''],
  ['supplied', { description: '  Bring the lab worksheet  ' }, 'Bring the lab worksheet'],
  ['500 characters', { description: 'a'.repeat(500) }, 'a'.repeat(500)]
]) {
  test(`accepts ${label} description and returns it in GET`, async () => {
    const response = await post({ ...validDeadline, ...input });
    assert.equal(response.status, 201);
    const { deadline } = await response.json();
    assert.equal(deadline.description, expected);
    const { deadlines } = await getDeadlines();
    assert.deepEqual(deadlines.find((item) => item.id === deadline.id), deadline);
  });
}

for (const [label, description] of [
  ['number', 123], ['null', null], ['boolean', false], ['array', []], ['object', {}]
]) {
  test(`rejects ${label} description without writing a deadline`, async () => {
    await assertRejected(
      () => post({ ...validDeadline, description }),
      400,
      invalidField('description', 'Must be a string')
    );
  });
}

test('rejects a 501-character description without writing a deadline', async () => {
  await assertRejected(
    () => post({ ...validDeadline, description: 'a'.repeat(501) }),
    400,
    invalidField('description', 'Must be 500 characters or fewer')
  );
});

const monthEnds = [
  '01-31', '02-28', '03-31', '04-30', '05-31', '06-30',
  '07-31', '08-31', '09-30', '10-31', '11-30', '12-31'
];

for (const date of [
  '0096-02-29', '2000-02-29', '2028-02-29', '2026-03-01',
  ...monthEnds.map((end) => `2026-${end}`)
]) {
  test(`accepts calendar date ${date}`, async () => {
    const response = await post({ ...validDeadline, date });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).deadline.date, date);
  });
}

for (const date of [
  '0097-02-29', '1900-02-29', '2100-02-29', '2026-00-01', '2026-13-01',
  '2026-06-00', '26-11-18', '18/11/2026', '2026-2-03',
  ...monthEnds.map((end) => `2026-${end.slice(0, 3)}${Number(end.slice(3)) + 1}`)
]) {
  test(`rejects calendar input ${date} without writing a deadline`, async () => {
    await assertRejected(
      () => post({ ...validDeadline, date }),
      400,
      invalidField('date', 'Must be a real date in YYYY-MM-DD format')
    );
  });
}

test('returns a safe JSON error for malformed JSON', async () => {
  await assertRejected(() => postJson('{"title":'), 400, { error: 'Invalid JSON body' });
});

test('enforces the application JSON body limit', async () => {
  await assertRejected(
    () => post({ ...validDeadline, description: 'a'.repeat(17 * 1024) }),
    413,
    { error: 'Invalid request' }
  );
});
