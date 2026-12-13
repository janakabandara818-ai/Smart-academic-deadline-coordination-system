import assert from 'node:assert/strict';

const frontend = process.env.SMOKE_FRONTEND_URL ?? 'http://localhost:8080';
const backend = process.env.SMOKE_BACKEND_URL ?? 'http://127.0.0.1:5030';

async function get(base, path, contentType, headers) {
  const response = await fetch(new URL(path, base), { headers, signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200, path);
  assert.match(response.headers.get('content-type') ?? '', contentType, path);
  return response;
}

const home = await (await get(frontend, '/', /text\/html/)).text();
const calendar = await (await get(frontend, '/calendar', /text\/html/)).text();
assert.equal(calendar, home, 'Direct calendar navigation should serve the SPA entry point');
assert.match(home, /id="root"/);
const bundle = home.match(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(bundle, 'The SPA should reference a production JS bundle');
assert.ok((await (await get(frontend, bundle, /javascript/)).text()).length > 0);

const origin = new URL(frontend).origin;
const moduleResponse = await get(backend, '/api/modules', /application\/json/, { Origin: origin });
assert.equal(moduleResponse.headers.get('access-control-allow-origin'), origin);
const modules = await moduleResponse.json();
const deadlines = await (await get(backend, '/api/deadlines', /application\/json/)).json();
assert.ok(Array.isArray(modules.modules) && modules.modules.length > 0);
assert.match(modules.source, /sample data/i);
assert.ok(Array.isArray(deadlines.deadlines) && deadlines.deadlines.length > 0);
assert.equal(deadlines.count, deadlines.deadlines.length);
assert.equal(deadlines.moduleId, 'all');
assert.match(deadlines.source, /sample data/i);

console.log('Frontend home, calendar deep link, production bundle, backend sample API and CORS passed.');
