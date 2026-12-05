/* Pulso de Fe — lectura de citas bíblicas tolerante a errores (navegador y Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PulsoBible = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const NAMES = [
    'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut',
    '1 Samuel', '2 Samuel', '1 Reyes', '2 Reyes', '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías',
    'Ester', 'Job', 'Salmos', 'Proverbios', 'Eclesiastés', 'Cantares', 'Isaías', 'Jeremías',
    'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós', 'Abdías', 'Jonás', 'Miqueas',
    'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías', 'Mateo', 'Marcos', 'Lucas',
    'Juan', 'Hechos', 'Romanos', '1 Corintios', '2 Corintios', 'Gálatas', 'Efesios', 'Filipenses',
    'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemón',
    'Hebreos', 'Santiago', '1 Pedro', '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis'
  ];

  // Abreviaturas comunes además del nombre completo (sin tildes, en minúscula).
  const EXTRA = {
    1: ['gen', 'gn'], 2: ['ex', 'exo'], 3: ['lev', 'lv'], 4: ['num', 'nm'], 5: ['deut', 'dt'], 6: ['jos'], 7: ['jue', 'jc'],
    9: ['1sam', '1 s'], 10: ['2sam', '2 s'], 11: ['1rey', '1 r'], 12: ['2rey', '2 r'], 13: ['1cro', '1 cr'], 14: ['2cro', '2 cr'],
    15: ['esd'], 16: ['neh'], 17: ['est'], 19: ['salmo', 'sal', 'sl'], 20: ['prov', 'pr'], 21: ['ecl', 'ecle'],
    22: ['cant', 'cantar de los cantares', 'cantares'], 23: ['isa', 'is'], 24: ['jer'], 25: ['lam'], 26: ['ez', 'eze'],
    27: ['dan', 'dn'], 28: ['os'], 33: ['miq'], 35: ['hab'], 36: ['sof'], 37: ['hag'], 38: ['zac'], 39: ['mal'],
    40: ['mt', 'mat'], 41: ['mc', 'mr', 'mar'], 42: ['lc', 'luc'], 43: ['jn', 'jua'], 44: ['hch', 'hec'],
    45: ['rom', 'ro'], 46: ['1cor', '1 co'], 47: ['2cor', '2 co'], 48: ['gal'], 49: ['ef', 'efe'], 50: ['fil', 'flp'],
    51: ['col'], 52: ['1tes', '1 ts'], 53: ['2tes', '2 ts'], 54: ['1tim', '1 ti'], 55: ['2tim', '2 ti'], 56: ['tit'],
    57: ['flm', 'filem'], 58: ['heb'], 59: ['stg', 'sant', 'snt'], 60: ['1ped', '1 p', '1pe'], 61: ['2ped', '2 p', '2pe'],
    62: ['1jn', '1 jn'], 63: ['2jn', '2 jn'], 64: ['3jn', '3 jn'], 65: ['jud'], 66: ['apoc', 'ap', 'apo']
  };

  const VERSIONS = ['RV1960', 'NTV', 'LBLA', 'RV2004', 'BTX3', 'PDT', 'NTBT', 'KJV', 'NKJV', 'ESV', 'NLT'];

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const flat = (s) => norm(s).replace(/[^a-z0-9]/g, '');

  // [{ n: número de libro, a: alias sin espacios/tildes }]
  const ALIASES = [];
  NAMES.forEach((name, i) => {
    const n = i + 1;
    new Set([flat(name), ...(EXTRA[n] || []).map(flat)]).forEach((a) => ALIASES.push({ n, a }));
  });

  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  // Devuelve el número de libro (1-66) o 0 si no hay coincidencia clara.
  function findBook(query) {
    const q = flat(query);
    if (!q) return 0;
    const exact = ALIASES.find((x) => x.a === q);
    if (exact) return exact.n;
    if (q.length >= 2) {
      const pre = ALIASES.filter((x) => x.a.startsWith(q));
      const books = new Set(pre.map((x) => x.n));
      if (books.size === 1) return pre[0].n;
      if (books.size > 1 && q.length >= 3) {
        pre.sort((x, y) => x.a.length - y.a.length || x.n - y.n);
        return pre[0].n;
      }
      if (books.size > 1) return 0; // ambiguo ("ju")
    }
    if (q.length >= 4) {
      let best = 0, bestD = 99;
      for (const x of ALIASES) {
        if (x.a.length < 4) continue;
        const d = lev(q, x.a);
        const limit = x.a.length >= 7 ? 2 : 1;
        if (d <= limit && d < bestD) { best = x.n; bestD = d; }
      }
      return best;
    }
    return 0;
  }

  const LETTERS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
  const REF_RE = new RegExp(
    '^\\s*((?:[1-3]\\s*)?[' + LETTERS + '.]+(?:\\s+[' + LETTERS + '.]+)*?)\\s*(\\d{1,3})' +
    '(?:\\s*[:.,]\\s*|\\s+)?(?:(\\d{1,3})(?:\\s*[-–—]\\s*(\\d{1,3}))?)?\\s*$'
  );

  // "Juan 3:16", "jn 3 16-18", "1 co 13", "salmo 23" → { book, name, chapter, vStart, vEnd }
  // null si no parece una cita (se trata como búsqueda por palabras); { error } si el libro no existe.
  function parseReference(raw) {
    const m = String(raw || '').match(REF_RE);
    if (!m) return null;
    const book = findBook(m[1]);
    if (!book) return { error: 'libro', input: m[1].trim() };
    const chapter = Number(m[2]);
    let vStart = m[3] ? Number(m[3]) : 1;
    let vEnd = m[4] ? Number(m[4]) : (m[3] ? vStart : 999);
    if (vEnd < vStart) [vStart, vEnd] = [vEnd, vStart];
    return { book, name: NAMES[book - 1], chapter, vStart, vEnd, whole: !m[3] };
  }

  function formatRef(name, chapter, vStart, vEnd) {
    if (vStart == null) return `${name} ${chapter}`;
    return vEnd && vEnd !== vStart ? `${name} ${chapter}:${vStart}-${vEnd}` : `${name} ${chapter}:${vStart}`;
  }

  return { NAMES, VERSIONS, findBook, parseReference, formatRef, norm };
});
