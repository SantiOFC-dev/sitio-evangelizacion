const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createLive } = require('../live-sync');

const ROOM = 'abcd1234ef';
const KEY = 'k'.repeat(20);
const KEY2 = 'z'.repeat(20);
const st = (n) => ({ cues: [{ id: 'a', slides: [{ text: n }] }], settings: {} });

function boot() {
  const live = createLive();
  const server = http.createServer((req, res) => {
    const m = req.url.match(/^\/live\/([^/]+)\/(stream|state)$/);
    if (!m) { res.statusCode = 404; return res.end(); }
    if (m[2] === 'stream') return live.stream(m[1], req, res);
    if (req.method === 'GET') return live.snapshot(m[1], res);
    let b = ''; req.on('data', (c) => (b += c));
    req.on('end', () => {
      const out = live.publish(m[1], req.headers['x-sync-key'], JSON.parse(b || '{}'), '1.1.1.1');
      res.statusCode = out.status; res.end(JSON.stringify(out));
    });
  });
  return new Promise((r) => server.listen(0, () => r({ live, server, port: server.address().port })));
}
const post = (port, room, key, body) => new Promise((resolve) => {
  const req = http.request({ port, path: `/live/${room}/state`, method: 'POST', headers: { 'x-sync-key': key || '' } }, (res) => {
    let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(d) }));
  });
  req.end(JSON.stringify(body));
});

test('un visor recibe el estado publicado y rechaza llaves ajenas', async () => {
  const { live, server, port } = await boot();
  const events = [];
  const req = http.get({ port, path: `/live/${ROOM}/stream` }, (res) => {
    res.setEncoding('utf8');
    res.on('data', (c) => events.push(c));
  });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal((await post(port, ROOM, KEY, { state: st('uno'), from: 'x' })).status, 200);
  assert.equal((await post(port, ROOM, KEY2, { state: st('dos') })).status, 403);
  assert.equal((await post(port, ROOM, '', { state: st('tres') })).status, 401);
  assert.equal((await post(port, ROOM, KEY, { state: { cues: 'no' } })).status, 400);
  await new Promise((r) => setTimeout(r, 100));
  const all = events.join('');
  assert.match(all, /event: state/);
  assert.match(all, /"text":"uno"/);
  assert.doesNotMatch(all, /"dos"|"tres"/);
  req.destroy(); live._stop(); server.close();
});

test('visor tardío recibe el último estado al conectar', async () => {
  const { live, server, port } = await boot();
  await post(port, ROOM, KEY, { state: st('ultimo') });
  const got = await new Promise((resolve) => {
    http.get({ port, path: `/live/${ROOM}/stream` }, (res) => {
      res.setEncoding('utf8');
      res.on('data', (c) => { if (c.includes('ultimo')) { resolve(c); res.destroy(); } });
    });
  });
  assert.match(got, /ultimo/);
  live._stop(); server.close();
});
