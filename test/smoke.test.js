const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { getDailyPromise, searchPromises } = require('../promesas');

const root = path.resolve(__dirname, '..');

test('core files and HTML pages exist', () => {
  for (const file of [
    'server.js',
    'telegram-bot.js',
    'promesas.js',
    'index.html',
    'biblia.html',
    'alabanza.html',
    'panel.html',
    'privacidad.html',
    'terminos.html',
    'cookies.html',
    'external-apis.js',
    'offline.html',
    'public/manifest.webmanifest',
    'public/sw.js',
    'public/pwa-client.js',
    'img/icon-192.png',
    'img/icon-512.png',
    'img/apple-touch-icon.png'
  ]) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing ${file}`);
  }
});

test('server.js, external-apis.js, promesas.js and telegram-bot.js pass syntax check', () => {
  for (const file of ['server.js', 'external-apis.js', 'promesas.js', 'telegram-bot.js']) {
    execFileSync('node', ['--check', path.join(root, file)]);
  }
});

test('promesas helper returns daily promise and filters by keyword', () => {
  const daily = getDailyPromise(new Date('2026-11-21T09:00:00Z'));
  assert.ok(daily.cita && daily.texto);
  const matches = searchPromises('paz');
  assert.ok(matches.length >= 2);
});

test('live /api/health, /api/promesa/hoy and /api/promesas endpoints respond 200', async () => {
  const healthRes = await fetch('http://127.0.0.1:3020/api/health');
  assert.equal(healthRes.status, 200);

  const dailyRes = await fetch('http://127.0.0.1:3020/api/promesa/hoy');
  assert.equal(dailyRes.status, 200);
  const dailyJson = await dailyRes.json();
  assert.equal(dailyJson.ok, true);
  assert.ok(dailyJson.promesa.cita);

  const searchRes = await fetch('http://127.0.0.1:3020/api/promesas?q=paz');
  assert.equal(searchRes.status, 200);
  const searchJson = await searchRes.json();
  assert.ok(searchJson.total >= 2);
});

test('live PWA endpoints respond with valid content', async () => {
  const manifestRes = await fetch('http://127.0.0.1:3020/manifest.webmanifest');
  assert.equal(manifestRes.status, 200);
  const manifestJson = await manifestRes.json();
  assert.equal(manifestJson.short_name, 'Pulso de Fe');
  assert.equal(manifestJson.display, 'standalone');
  assert.ok(manifestJson.icons.length >= 2);

  const swRes = await fetch('http://127.0.0.1:3020/sw.js');
  assert.equal(swRes.status, 200);
  const swText = await swRes.text();
  assert.ok(swText.includes('Service Worker PWA'));

  const clientRes = await fetch('http://127.0.0.1:3020/pwa-client.js');
  assert.equal(clientRes.status, 200);
  const clientText = await clientRes.text();
  assert.ok(clientText.includes('PWA Client Controller'));

  const offlineRes = await fetch('http://127.0.0.1:3020/offline.html');
  assert.equal(offlineRes.status, 200);
});

test('legal pages respond 200', async () => {
  for (const page of ['/privacidad', '/terminos', '/terminos-de-uso', '/cookies']) {
    const res = await fetch(`http://127.0.0.1:3020${page}`);
    assert.equal(res.status, 200, `${page} should return 200`);
  }
});

test('public read-only APIs respond 200 with open CORS', async () => {
  for (const ep of [
    '/api/public/info',
    '/api/public/versiculo-hoy',
    '/api/public/promesas?q=paz',
    '/api/public/oraciones',
    '/api/public/testimonios',
    '/api/public/devocional',
    '/api/public/plan',
    '/api/public/network',
    '/api/integraciones/estado'
  ]) {
    const res = await fetch(`http://127.0.0.1:3020${ep}`, {
      headers: { Origin: 'https://ejemplo-externo.org' }
    });
    assert.equal(res.status, 200, `${ep} should return 200`);
    assert.equal(res.headers.get('access-control-allow-origin'), '*', `${ep} should allow CORS *`);
    const body = await res.json();
    assert.equal(body.ok, true);
  }
});
