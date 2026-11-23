const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { getDailyPromise, searchPromises } = require('../promesas');

const root = path.resolve(__dirname, '..');

test('core files and HTML pages exist', () => {
  for (const file of ['server.js', 'telegram-bot.js', 'promesas.js', 'index.html', 'biblia.html', 'alabanza.html', 'panel.html']) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing ${file}`);
  }
});

test('server.js, promesas.js and telegram-bot.js pass syntax check', () => {
  for (const file of ['server.js', 'promesas.js', 'telegram-bot.js']) {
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
