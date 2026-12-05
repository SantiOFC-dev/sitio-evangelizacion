const test = require('node:test');
const assert = require('node:assert/strict');
const PB = require('../public/bible-ref.js');

const ok = (raw, book, chapter, vs, ve) => {
  const r = PB.parseReference(raw);
  assert.ok(r && !r.error, raw + ' → ' + JSON.stringify(r));
  assert.deepEqual([r.book, r.chapter, r.vStart, r.vEnd], [book, chapter, vs, ve], raw);
};

test('citas comunes', () => {
  ok('Juan 3:16', 43, 3, 16, 16);
  ok('jn 3 16', 43, 3, 16, 16);
  ok('Juan 3.16', 43, 3, 16, 16);
  ok('Salmos 23:1-3', 19, 23, 1, 3);
  ok('salmo 119:112-105', 19, 119, 105, 112);
  ok('1 co 13', 46, 13, 1, 999);
  ok('1 Juan 4:8', 62, 4, 8, 8);
  ok('1cor 13:4-7', 46, 13, 4, 7);
  ok('Génesis 1', 1, 1, 1, 999);
  ok('apoc 21:4', 66, 21, 4, 4);
});

test('tolera tildes ausentes y errores de tipeo', () => {
  ok('genesis 1:1', 1, 1, 1, 1);
  ok('jenesis 1:1', 1, 1, 1, 1);
  ok('mateo 5:3', 40, 5, 3, 3);
  ok('matio 5:3', 40, 5, 3, 3);
  ok('romanoz 8:28', 45, 8, 28, 28);
  ok('filipences 4:13', 50, 4, 13, 13);
});

test('libro desconocido, ambiguo o texto libre', () => {
  assert.equal(PB.parseReference('xyzabc 3:16').error, 'libro');
  assert.equal(PB.parseReference('ju 3:16').error, 'libro');
  assert.equal(PB.parseReference('no temas porque yo estoy contigo'), null);
  assert.equal(PB.parseReference('amor'), null);
});

test('formatRef', () => {
  assert.equal(PB.formatRef('Juan', 3, 16, 16), 'Juan 3:16');
  assert.equal(PB.formatRef('Salmos', 23, 1, 6), 'Salmos 23:1-6');
});
