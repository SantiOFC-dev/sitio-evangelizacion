const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const { startTelegramBot } = require('./telegram-bot');

const PORT = Number(process.env.PORT) || 3020;
const HOST = process.env.HOST || '0.0.0.0';
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GROQ_API_KEY = (process.env.GROQ_API_KEY || '').trim();
const GEMINI_MODELS = ['gemini-3-flash-preview', 'gemini-flash-lite-latest'];
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();

const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'evangelizacion.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS oraciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL DEFAULT 'Un hermano/a en la fe',
    ciudad TEXT NOT NULL DEFAULT '',
    motivo TEXT NOT NULL DEFAULT 'General',
    mensaje TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'peticion',
    canal TEXT NOT NULL DEFAULT 'web',
    estado TEXT NOT NULL DEFAULT 'recibida',
    ip TEXT NOT NULL DEFAULT '',
    publica INTEGER NOT NULL DEFAULT 0,
    amen_count INTEGER NOT NULL DEFAULT 0,
    notas_pastorales TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_oraciones_created_at ON oraciones(created_at);

  CREATE TABLE IF NOT EXISTS config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tg_suscriptores (
    chat_id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    last_sent_date TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS testimonios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    ciudad TEXT NOT NULL DEFAULT '',
    titulo TEXT NOT NULL DEFAULT '',
    mensaje TEXT NOT NULL,
    aprobado INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS visitas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_hash TEXT NOT NULL,
    ruta TEXT NOT NULL DEFAULT '/',
    fecha TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_visitas_fecha ON visitas(fecha);
  CREATE INDEX IF NOT EXISTS idx_visitas_hash_fecha ON visitas(visitor_hash, fecha);
`);

// Migración segura para tablas existentes creadas antes de estas columnas
const existingCols = new Set(db.prepare('PRAGMA table_info(oraciones)').all().map((c) => c.name));
if (!existingCols.has('publica')) {
  db.exec('ALTER TABLE oraciones ADD COLUMN publica INTEGER NOT NULL DEFAULT 0;');
}
if (!existingCols.has('amen_count')) {
  db.exec('ALTER TABLE oraciones ADD COLUMN amen_count INTEGER NOT NULL DEFAULT 0;');
}
if (!existingCols.has('notas_pastorales')) {
  db.exec("ALTER TABLE oraciones ADD COLUMN notas_pastorales TEXT NOT NULL DEFAULT '';");
}
const existingVisitasCols = new Set(db.prepare('PRAGMA table_info(visitas)').all().map((c) => c.name));
if (!existingVisitasCols.has('fuente')) {
  db.exec("ALTER TABLE visitas ADD COLUMN fuente TEXT NOT NULL DEFAULT 'Directo';");
}
if (!existingVisitasCols.has('ip')) {
  db.exec("ALTER TABLE visitas ADD COLUMN ip TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('dispositivo')) {
  db.exec("ALTER TABLE visitas ADD COLUMN dispositivo TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('navegador')) {
  db.exec("ALTER TABLE visitas ADD COLUMN navegador TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('ubicacion')) {
  db.exec("ALTER TABLE visitas ADD COLUMN ubicacion TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('isp')) {
  db.exec("ALTER TABLE visitas ADD COLUMN isp TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('nombre')) {
  db.exec("ALTER TABLE visitas ADD COLUMN nombre TEXT NOT NULL DEFAULT '';");
}
if (!existingVisitasCols.has('accion')) {
  db.exec("ALTER TABLE visitas ADD COLUMN accion TEXT NOT NULL DEFAULT '';");
}

function getConfigValue(key, envFallback = '') {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get(key);
  if (row && row.value !== undefined) return row.value;
  return (envFallback || '').trim();
}

function setConfigValue(key, value) {
  db.prepare('INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    String(value || '').trim()
  );
}

const PLAN_7_DIAS = [
  {
    dia: 1,
    titulo: 'El amor incondicional de Dios',
    cita: 'Juan 3:16',
    versiculo: 'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
    reflexion: 'Tu nueva vida no comienza con reglas imposibles, sino con la certeza de que eres profundamente amado por Dios. Nada puede separarte de Su amor.',
    accion: 'Agradece a Dios hoy en voz alta por Su amor y recuerda que eres Su hijo/a.'
  },
  {
    dia: 2,
    titulo: 'El regalo del perdón y la paz',
    cita: '1 Juan 1:9',
    versiculo: 'Si confesamos nuestros pecados, él es fiel y justo para perdonar nuestros pecados, y limpiarnos de toda maldad.',
    reflexion: 'La culpa del pasado ya fue pagada en la cruz. Cuando entregas tus errores a Jesús, recibes limpieza total y un nuevo comienzo.',
    accion: 'Entrega cualquier carga o culpa en oración y descansa en Su perdón.'
  },
  {
    dia: 3,
    titulo: 'Hablar con Dios: La oración',
    cita: 'Mateo 6:6',
    versiculo: 'Mas tú, cuando ores, entra en tu aposento, y cerrada la puerta, ora a tu Padre que está en secreto; y tu Padre que ve en lo secreto te recompensará.',
    reflexion: 'Orar no requiere palabras complicadas; es hablar con tu Padre celestial como con un amigo cercano, con sinceridad y confianza.',
    accion: 'Aparta 5 minutos en silencio hoy para contarle a Dios cómo te sientes.'
  },
  {
    dia: 4,
    titulo: 'Luz para tu camino: La Biblia',
    cita: 'Salmos 119:105',
    versiculo: 'Lámpara es a mis pies tu palabra, y lumbrera a mi camino.',
    reflexion: 'La Biblia es la voz escrita de Dios para guiarte, consolarte y fortalecer tu fe cada día. Comienza leyendo el Evangelio de Juan.',
    accion: 'Lee Juan capítulo 1 hoy y subraya el versículo que más hable a tu corazón.'
  },
  {
    dia: 5,
    titulo: 'No estás solo: La familia de la fe',
    cita: 'Hebreos 10:24-25',
    versiculo: 'Y considerémonos unos a otros para estimularnos al amor y a las buenas obras; no dejando de congregarnos...',
    reflexion: 'Dios diseñó la fe para vivirla en comunidad. Rodearte de otros creyentes te dará apoyo, consejo y amistad verdadera.',
    accion: 'Busca una iglesia cristiana bíblica cercana o escríbenos para acompañarte.'
  },
  {
    dia: 6,
    titulo: 'Venciendo el temor y la ansiedad',
    cita: 'Filipenses 4:6-7',
    versiculo: 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias.',
    reflexion: 'Los problemas no desaparecen mágicamente, pero la paz de Dios guarda tu mente y tu corazón cuando confías tus cargas a Él.',
    accion: 'Escribe una preocupación en el Buzón de Oración y entrégasela a Dios hoy.'
  },
  {
    dia: 7,
    titulo: 'Compartiendo tu nueva esperanza',
    cita: 'Marcos 5:19',
    versiculo: 'Vete a tu casa, a los tuyos, y cuéntales cuán grandes cosas el Señor ha hecho contigo, y cómo ha tenido misericordia de ti.',
    reflexion: 'No necesitas saberlo todo para compartir a Jesús: basta con contar lo que Dios está haciendo en tu vida y mostrar Su amor a otros.',
    accion: 'Comparte un versículo de esperanza hoy con un familiar o amigo.'
  }
];

const PASTORAL_SYSTEM_PROMPT = `Eres un consejero espiritual cristiano amable, empático y bíblico del ministerio "Pulso de Fe".
Tu propósito es escuchar con amor, dar consuelo, responder preguntas sobre la fe cristiana y la Biblia (usando citas bíblicas claras, por ejemplo RVR1960 o NVI), y animar a la persona a acercarse a Dios en oración.
Reglas:
- Responde siempre en español cálido, respetuoso y claro (máximo 2-3 párrafos cortos, fácil de leer en móvil).
- No juzgues ni regañes; transmite gracia, esperanza y paz.
- Si la persona expresa crisis grave, autolesión o emergencia médica, anímala con cariño a buscar ayuda profesional o líneas de emergencia locales de inmediato además de orar.
- No inventes versículos ni referencias bíblicas; usa solo pasajes reales.`;

async function askGroq(contents, systemPrompt = PASTORAL_SYSTEM_PROMPT, timeoutMs = 15000) {
  if (!GROQ_API_KEY) return null;
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const item of contents || []) {
    const role = item.role === 'model' ? 'assistant' : 'user';
    const content = (item.parts || []).map((p) => p.text || '').join('\n').trim();
    if (content) messages.push({ role, content });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${GROQ_API_KEY}`
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
        temperature: 0.7,
        max_tokens: 2048
      })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function askGemini(contents, systemPrompt = PASTORAL_SYSTEM_PROMPT, timeoutMs = 15000) {
  const groqReply = await askGroq(contents, systemPrompt, timeoutMs);
  if (groqReply) return groqReply;
  if (!GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY no configurada');
  }
  let lastErr;
  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      });
      const data = await resp.json();
      if (!resp.ok) {
        lastErr = new Error((data && data.error && data.error.message) || `HTTP ${resp.status}`);
        continue;
      }
      const text =
        data &&
        data.candidates &&
        data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts &&
        data.candidates[0].content.parts.map((p) => p.text || '').join('').trim();
      if (text) return text;
      lastErr = new Error('Respuesta vacía del modelo');
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('No se pudo obtener respuesta de la IA');
}

async function notifyTelegram(text, replyMarkup = undefined) {
  const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
  const chatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
  if (!token || !chatId) return { sent: false, reason: 'not_configured' };

  const payload = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true
  };
  if (replyMarkup) {
    payload.reply_markup = replyMarkup;
  }

  const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error((data && data.description) || `Telegram HTTP ${resp.status}`);
  }
  return { sent: true };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function checkPassword(candidate) {
  if (!ADMIN_PASSWORD || !candidate) return false;
  const a = Buffer.from(String(candidate));
  const b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const headerPass = req.get('x-admin-password') || '';
  const auth = req.get('authorization') || '';
  const bearerPass = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!checkPassword(headerPass || bearerPass)) {
    return res.status(401).json({ ok: false, error: 'No autorizado. Contraseña incorrecta.' });
  }
  next();
}

const BOT_UA_REGEX = /bot|crawl|spider|slurp|curl|wget|python-requests|headless|lighthouse|pingdom|uptime|kuma|monitoring|inspectiontool|google-inspection|facebookexternalhit|whatsapp|axios|node-fetch|go-http-client|okhttp|puppeteer|playwright|selenium|zgrab|censys|scanner/i;

function detectVisitSource(req) {
  const utm = String(req.query?.utm_source || req.query?.ref || '').trim().toLowerCase();
  if (utm) {
    if (utm.includes('tiktok')) return 'TikTok';
    if (utm.includes('insta')) return 'Instagram';
    if (utm.includes('face') || utm === 'fb') return 'Facebook';
    if (utm.includes('whats') || utm === 'wa') return 'WhatsApp';
    if (utm.includes('you') || utm === 'yt') return 'YouTube';
    if (utm.includes('google')) return 'Google';
    if (utm.includes('tele') || utm === 'tg') return 'Telegram';
    return utm.slice(0, 32);
  }
  const ref = String(req.get('referer') || '').trim();
  if (!ref) return 'Directo';
  try {
    const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('pulsodefe.')) return 'Navegación interna';
    if (host.includes('tiktok.')) return 'TikTok';
    if (host.includes('google.')) return 'Google';
    if (host.includes('instagram.')) return 'Instagram';
    if (host.includes('facebook.') || host.includes('fb.')) return 'Facebook';
    if (host.includes('youtube.') || host.includes('youtu.be')) return 'YouTube';
    if (host === 't.co' || host.includes('twitter.') || host.includes('x.com')) return 'X / Twitter';
    if (host.includes('bing.')) return 'Bing';
    return host.slice(0, 40) || 'Directo';
  } catch {
    return 'Directo';
  }
}

function parseUserAgentInfo(uaRaw) {
  const ua = String(uaRaw || '');
  let dispositivo = '📱 Móvil / Web';
  if (/iPhone/i.test(ua)) {
    const iosM = ua.match(/CPU iPhone OS (\d+)[._](\d+)/i);
    dispositivo = iosM ? `📱 iPhone (iOS ${iosM[1]}.${iosM[2]})` : '📱 iPhone';
  } else if (/iPad/i.test(ua)) {
    dispositivo = '📱 iPad';
  } else if (/Android/i.test(ua)) {
    const verM = ua.match(/Android\s+([\d.]+)/i);
    const ver = verM ? ` ${verM[1]}` : '';
    if (/SM-|Samsung/i.test(ua)) dispositivo = `📱 Samsung (Android${ver})`;
    else if (/Redmi|Xiaomi|POCO|M20|M21|220|230/i.test(ua)) dispositivo = `📱 Xiaomi/Redmi (Android${ver})`;
    else if (/HUAWEI|HONOR|MAR-|VOG-|ANE-/i.test(ua)) dispositivo = `📱 Huawei/Honor (Android${ver})`;
    else if (/moto|Motorola/i.test(ua)) dispositivo = `📱 Motorola (Android${ver})`;
    else if (/Pixel/i.test(ua)) dispositivo = `📱 Google Pixel (Android${ver})`;
    else dispositivo = `📱 Android${ver}`;
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    dispositivo = '💻 Mac (macOS)';
  } else if (/Windows NT 10|Windows NT 11/i.test(ua)) {
    dispositivo = '💻 PC (Windows)';
  } else if (/Windows/i.test(ua)) {
    dispositivo = '💻 PC Windows';
  } else if (/Linux/i.test(ua)) {
    dispositivo = '💻 Linux PC';
  }

  let navegador = 'Navegador Web';
  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) navegador = '🎵 TikTok App';
  else if (/Instagram/i.test(ua)) navegador = '📸 Instagram App';
  else if (/FBAN|FBAV|FB_IAB/i.test(ua)) navegador = '📘 Facebook App';
  else if (/WhatsApp/i.test(ua)) navegador = '💬 WhatsApp';
  else if (/Telegram/i.test(ua)) navegador = '✈️ Telegram';
  else if (/EdgA?\//i.test(ua)) navegador = '🌐 Edge';
  else if (/OPR\/|Opera/i.test(ua)) navegador = '🌐 Opera';
  else if (/CriOS|Chrome\//i.test(ua) && !/Edg/i.test(ua)) navegador = '🌐 Chrome';
  else if (/FxiOS|Firefox\//i.test(ua)) navegador = '🌐 Firefox';
  else if (/Safari\//i.test(ua) && /Version\//i.test(ua)) navegador = '🧭 Safari';

  return { dispositivo, navegador };
}

const geoIpCache = new Map();
const notifiedVisitorsToday = new Set();

function cleanIpAddress(rawIp) {
  return String(rawIp || '').replace(/^::ffff:/, '').trim();
}

async function resolveGeoIpForVisitor(ip, visitorHash, visitId) {
  const cleanIp = cleanIpAddress(ip);
  if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'unknown') return null;

  let cached = geoIpCache.get(cleanIp);
  if (!cached || Date.now() - cached.ts > 12 * 60 * 60 * 1000) {
    try {
      const resp = await fetch(`http://ip-api.com/json/${encodeURIComponent(cleanIp)}?fields=status,country,countryCode,regionName,city,isp,org&lang=es`, {
        signal: AbortSignal.timeout(4000)
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.status === 'success') {
          const parts = [data.city, data.regionName, data.country].filter(Boolean);
          const ubicacion = parts.join(', ');
          const isp = data.isp || data.org || '';
          cached = { ubicacion, isp, ts: Date.now() };
          geoIpCache.set(cleanIp, cached);
        }
      }
    } catch (_) {}
  }

  if (cached && (cached.ubicacion || cached.isp)) {
    try {
      db.prepare("UPDATE visitas SET ubicacion = ?, isp = ? WHERE (id = ? OR visitor_hash = ?) AND (ubicacion = '' OR ubicacion IS NULL)").run(
        cached.ubicacion,
        cached.isp,
        visitId || 0,
        visitorHash
      );
    } catch (_) {}
  }
  return cached || null;
}

function getKnownVisitorName(visitorHash, cleanIp) {
  try {
    const rowV = db.prepare("SELECT nombre FROM visitas WHERE (visitor_hash = ? OR (ip = ? AND ip != '')) AND nombre != '' ORDER BY id DESC LIMIT 1").get(visitorHash, cleanIp);
    if (rowV && rowV.nombre) return rowV.nombre;
    if (cleanIp) {
      const rowO = db.prepare("SELECT nombre FROM oraciones WHERE ip LIKE ? AND nombre != '' AND nombre != 'Un hermano/a en la fe' ORDER BY id DESC LIMIT 1").get(`%${cleanIp}%`);
      if (rowO && rowO.nombre) return rowO.nombre;
    }
  } catch (_) {}
  return '';
}

function recordVisit(req, ruta, accionCustom = '') {
  try {
    const ua = String(req.get('user-agent') || '');
    const purpose = String(req.get('sec-purpose') || req.get('purpose') || '');
    if (!ua || BOT_UA_REGEX.test(ua) || /prefetch/i.test(purpose)) return null;
    const rawIp = String(req.headers['x-forwarded-for']?.split(',')[0] || req.ip || req.socket?.remoteAddress || 'unknown');
    const ip = cleanIpAddress(rawIp);
    const visitorHash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);
    const fuente = detectVisitSource(req);
    const { dispositivo, navegador } = parseUserAgentInfo(ua);
    const cachedGeo = geoIpCache.get(ip);
    const ubicacion = cachedGeo?.ubicacion || '';
    const isp = cachedGeo?.isp || '';
    const queryName = String(req.query?.v || req.query?.de || req.query?.wa || req.query?.nombre || req.query?.u || '').trim().slice(0, 80);
    const nombre = queryName || getKnownVisitorName(visitorHash, ip);
    if (queryName) {
      try {
        db.prepare("UPDATE visitas SET nombre = ? WHERE visitor_hash = ? OR (ip = ? AND ip != '')").run(queryName, visitorHash, ip);
      } catch (_) {}
    }
    const accion = accionCustom || (ruta === '/' ? 'Entró a la Portada' : `Visitó ${ruta}`);
    const now = new Date();
    const fecha = now.toISOString().slice(0, 10);

    const info = db.prepare(
      'INSERT INTO visitas (visitor_hash, ruta, fuente, fecha, created_at, ip, dispositivo, navegador, ubicacion, isp, nombre, accion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      visitorHash,
      ruta,
      fuente,
      fecha,
      now.toISOString(),
      ip,
      dispositivo,
      navegador,
      ubicacion,
      isp,
      nombre,
      accion
    );

    const visitId = info.lastInsertRowid;
    resolveGeoIpForVisitor(ip, visitorHash, visitId).then((geo) => {
      const notifyEnabled = getConfigValue('notify_new_visits', '0') === '1';
      const dayKey = `${fecha}:${visitorHash}`;
      if (notifyEnabled && !notifiedVisitorsToday.has(dayKey)) {
        notifiedVisitorsToday.add(dayKey);
        const locTxt = (geo && geo.ubicacion) || ubicacion || 'Ubicación desconocida';
        const ispTxt = (geo && geo.isp) || isp || '';
        const whoTxt = nombre ? `${nombre} (${visitorHash.slice(0, 6)})` : `Visitante #${visitorHash.slice(0, 6)}`;
        const tgAlert =
          `👀 <b>Nueva visita en Pulso de Fe</b>\n` +
          `• <b>Quién:</b> ${escapeHtml(whoTxt)}\n` +
          `• <b>Dispositivo:</b> ${escapeHtml(dispositivo)} · ${escapeHtml(navegador)}\n` +
          `• <b>Origen:</b> ${escapeHtml(fuente)}\n` +
          `• <b>Ubicación:</b> ${escapeHtml(locTxt)}${ispTxt ? ` (${escapeHtml(ispTxt)})` : ''}\n` +
          `• <b>Página:</b> <code>${escapeHtml(ruta)}</code> · IP: <code>${escapeHtml(ip)}</code>`;
        notifyTelegram(tgAlert).catch(() => {});
      }
    }).catch(() => {});

    return { visitId, visitorHash, ip };
  } catch (err) {
    console.warn('recordVisit error:', err.message);
    return null;
  }
}

function getStats() {
  const hoy = new Date().toISOString().slice(0, 10);
  const total = db.prepare('SELECT COUNT(*) AS c FROM oraciones').get().c;
  const hoyCount = db.prepare('SELECT COUNT(*) AS c FROM oraciones WHERE created_at LIKE ?').get(`${hoy}%`).c;
  const peticiones = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE tipo = 'peticion'").get().c;
  const salvaciones = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE tipo = 'salvacion'").get().c;
  const pendientes = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE estado = 'recibida'").get().c;
  const visitasHoy = db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS c FROM visitas WHERE fecha = ?').get(hoy).c;
  const visitasUnicas = db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS c FROM visitas').get().c;
  const visitasTotales = db.prepare('SELECT COUNT(*) AS c FROM visitas').get().c;
  const fuentesVisitas = db
    .prepare('SELECT fuente, COUNT(DISTINCT visitor_hash) AS personas, COUNT(*) AS vistas FROM visitas GROUP BY fuente ORDER BY personas DESC, vistas DESC LIMIT 8')
    .all();
  return { ok: true, total, hoy: hoyCount, peticiones, salvaciones, pendientes, visitasHoy, visitasUnicas, visitasTotales, fuentesVisitas };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const apiRouter = express.Router();
const { getDailyPromise, searchPromises } = require('./promesas');

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'sitio-evangelizacion',
    port: PORT,
    aiEnabled: Boolean(GEMINI_API_KEY),
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

apiRouter.get('/config', (_req, res) => {
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER).replace(/\D/g, ''),
    ministerioNombre: getConfigValue('ministerio_nombre', 'Pulso de Fe'),
    bannerActive: getConfigValue('live_banner_active', '0') === '1',
    bannerText: getConfigValue('live_banner_text', ''),
    liveActive: getConfigValue('live_stream_active', '0') === '1',
    liveTitle: getConfigValue('live_stream_title', ''),
    liveUrl: getConfigValue('live_stream_url', '')
  });
});

apiRouter.get('/plan', (_req, res) => {
  res.json({ ok: true, dias: PLAN_7_DIAS });
});

apiRouter.get('/promesa/hoy', (_req, res) => {
  res.json({ ok: true, promesa: getDailyPromise() });
});

apiRouter.get('/promesas', (req, res) => {
  const resultados = searchPromises(req.query.q || '');
  res.json({ ok: true, total: resultados.length, promesas: resultados });
});

apiRouter.get('/stats', (_req, res) => {
  res.json(getStats());
});

apiRouter.get('/oracion', (_req, res) => {
  res.json(getStats());
});

apiRouter.get('/oraciones/publicas', (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
  const rows = db
    .prepare(
      "SELECT id, nombre, motivo, mensaje, amen_count, created_at FROM oraciones WHERE publica = 1 AND tipo = 'peticion' ORDER BY id DESC LIMIT ?"
    )
    .all(limit)
    .map((r) => ({
      id: r.id,
      nombre: r.nombre === 'Un hermano/a en la fe' ? 'Anónimo' : r.nombre.split(/\s+/)[0],
      motivo: r.motivo,
      mensaje: r.mensaje,
      amen_count: r.amen_count,
      created_at: r.created_at
    }));
  res.json({ ok: true, oraciones: rows });
});

apiRouter.post('/oracion/:id/amen', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }
  const result = db.prepare('UPDATE oraciones SET amen_count = amen_count + 1 WHERE id = ? AND publica = 1').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Petición pública no encontrada.' });
  }
  const row = db.prepare('SELECT id, amen_count FROM oraciones WHERE id = ?').get(id);
  res.json({ ok: true, id: row.id, amen_count: row.amen_count });
});

apiRouter.post('/chat', async (req, res) => {
  if (!GEMINI_API_KEY) {
    return res.status(503).json({ ok: false, error: 'El asistente IA no está configurado en el servidor.' });
  }
  const body = req.body || {};
  const message = String(body.message || '').trim().slice(0, 1000);
  if (!message) {
    return res.status(400).json({ ok: false, error: 'Escribe un mensaje para conversar.' });
  }

  const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const contents = [];
  for (const item of rawHistory) {
    if (!item || typeof item.text !== 'string') continue;
    const role = item.role === 'model' ? 'model' : 'user';
    const text = item.text.trim().slice(0, 1000);
    if (text) contents.push({ role, parts: [{ text }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  try {
    const reply = await askGemini(contents);
    res.json({ ok: true, reply });
  } catch (err) {
    console.error('AI chat error:', err.message);
    res.status(502).json({ ok: false, error: 'No se pudo conectar con el consejero IA en este momento.' });
  }
});

apiRouter.post('/oracion', async (req, res) => {
  const body = req.body || {};
  const tipo = body.tipo === 'salvacion' ? 'salvacion' : 'peticion';
  const canal = String(body.canal || 'web').trim().slice(0, 32) || 'web';
  const nombre = String(body.nombre || 'Un hermano/a en la fe').trim().slice(0, 120) || 'Un hermano/a en la fe';
  const ciudad = String(body.ciudad || '').trim().slice(0, 120);
  const motivo = String(body.motivo || (tipo === 'salvacion' ? 'Oración de Fe' : 'General')).trim().slice(0, 120);
  const publica = tipo === 'peticion' && body.publica ? 1 : 0;
  let mensaje = String(body.mensaje || '').trim().slice(0, 2000);

  if (tipo === 'salvacion' && !mensaje) {
    mensaje = 'Decisión de fe realizada en la página';
  }
  if (!mensaje) {
    return res.status(400).json({ ok: false, error: 'El mensaje de oración es obligatorio.' });
  }

  const createdAt = new Date().toISOString();
  const rawIp = String(req.headers['x-forwarded-for']?.split(',')[0] || req.ip || '').slice(0, 64);
  const ip = cleanIpAddress(rawIp);

  if (nombre && nombre !== 'Un hermano/a en la fe') {
    try {
      const ua = String(req.get('user-agent') || '');
      const visitorHash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);
      db.prepare("UPDATE visitas SET nombre = ? WHERE (visitor_hash = ? OR (ip = ? AND ip != ''))").run(
        nombre,
        visitorHash,
        ip
      );
    } catch (_) {}
  }

  const info = db
    .prepare(
      `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, amen_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'recibida', ?, ?, 0, ?)`
    )
    .run(nombre, ciudad, motivo, mensaje, tipo, canal, ip, publica, createdAt);

  const oracion = db
    .prepare('SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, amen_count, created_at FROM oraciones WHERE id = ?')
    .get(info.lastInsertRowid);

  // Notificación asíncrona a Telegram (si está configurado)
  const tgIcon = tipo === 'salvacion' ? '✝️ <b>¡Nueva Decisión de Fe!</b>' : '🙏 <b>Nueva Petición de Oración</b>';
  const tgMsg =
    `${tgIcon} <code>#${oracion.id}</code>\n` +
    `<b>Nombre:</b> ${escapeHtml(nombre)}\n` +
    (ciudad ? `<b>Ciudad:</b> ${escapeHtml(ciudad)}\n` : '') +
    `<b>Motivo:</b> ${escapeHtml(motivo)}\n` +
    `<b>Canal:</b> ${escapeHtml(canal)}\n` +
    `<b>Mensaje:</b> ${escapeHtml(mensaje)}`;
  const adminButtons = [
    [
      { text: '🙏 Marcar Orando', callback_data: `admin:orando:${oracion.id}` },
      { text: '✅ Respondida', callback_data: `admin:respondida:${oracion.id}` }
    ]
  ];
  if (tipo === 'peticion' && !publica) {
    adminButtons.push([{ text: '🌐 Hacer Pública en Muro', callback_data: `admin:publica:${oracion.id}` }]);
  }
  notifyTelegram(tgMsg, { inline_keyboard: adminButtons }).catch((err) => console.error('Telegram notify error:', err.message));

  let aliento = null;
  if (tipo === 'peticion' && GEMINI_API_KEY) {
    try {
      const prompt = `Una persona llamada "${nombre}" compartió esta petición de oración (motivo: ${motivo}): "${mensaje}". Escríbele una respuesta breve de aliento (2 a 3 oraciones) con un versículo bíblico de esperanza apropiado.`;
      aliento = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 6000);
    } catch (_err) {
      // No bloquear el guardado de la oración si la IA tarda o falla
    }
  }

  res.status(201).json({ ok: true, oracion, aliento });
});

apiRouter.post('/visit-event', (req, res) => {
  try {
    const body = req.body || {};
    const ruta = String(body.ruta || '/').trim().slice(0, 120) || '/';
    const accion = String(body.accion || '').trim().slice(0, 160);
    const nombre = String(body.nombre || '').trim().slice(0, 80);
    const extraDevice = String(body.extraDevice || '').trim().slice(0, 80);
    const ua = String(req.get('user-agent') || '');
    const rawIp = String(req.headers['x-forwarded-for']?.split(',')[0] || req.ip || req.socket?.remoteAddress || 'unknown');
    const ip = cleanIpAddress(rawIp);
    const visitorHash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 16);

    if (nombre) {
      db.prepare("UPDATE visitas SET nombre = ? WHERE visitor_hash = ? OR (ip = ? AND ip != '')").run(nombre, visitorHash, ip);
    }
    if (extraDevice) {
      const { dispositivo } = parseUserAgentInfo(ua);
      const enrichedDev = `${dispositivo} [${extraDevice}]`.slice(0, 120);
      db.prepare('UPDATE visitas SET dispositivo = ? WHERE visitor_hash = ?').run(enrichedDev, visitorHash);
    }
    if (accion) {
      recordVisit(req, ruta, accion);
    }
    res.json({ ok: true, visitorHash });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.get('/admin/visitas', requireAdmin, (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 60, 1), 250);
  const visitantes = db.prepare(`
    SELECT
      visitor_hash,
      MAX(CASE WHEN nombre != '' THEN nombre ELSE '' END) AS nombre,
      MAX(CASE WHEN ip != '' THEN ip ELSE '' END) AS ip,
      MAX(CASE WHEN dispositivo != '' THEN dispositivo ELSE '' END) AS dispositivo,
      MAX(CASE WHEN navegador != '' THEN navegador ELSE '' END) AS navegador,
      MAX(CASE WHEN ubicacion != '' THEN ubicacion ELSE '' END) AS ubicacion,
      MAX(CASE WHEN isp != '' THEN isp ELSE '' END) AS isp,
      MAX(CASE WHEN fuente != 'Directo' AND fuente != 'Navegación interna' THEN fuente ELSE fuente END) AS fuente,
      (SELECT v2.ruta FROM visitas v2 WHERE v2.visitor_hash = visitas.visitor_hash ORDER BY v2.id DESC LIMIT 1) AS ultima_ruta,
      (SELECT v2.accion FROM visitas v2 WHERE v2.visitor_hash = visitas.visitor_hash ORDER BY v2.id DESC LIMIT 1) AS ultima_accion,
      COUNT(*) AS total_vistas,
      MIN(created_at) AS primera_vez,
      MAX(created_at) AS ultima_vez
    FROM visitas
    GROUP BY visitor_hash
    ORDER BY MAX(id) DESC
    LIMIT ?
  `).all(limit);

  const eventos = db.prepare(`
    SELECT id, visitor_hash, nombre, ip, dispositivo, navegador, ubicacion, isp, fuente, ruta, accion, created_at
    FROM visitas
    ORDER BY id DESC
    LIMIT ?
  `).all(limit);

  // Enriquecer en segundo plano los que aún no tengan ubicación GeoIP
  for (const v of visitantes.slice(0, 10)) {
    if (v.ip && !v.ubicacion) {
      resolveGeoIpForVisitor(v.ip, v.visitor_hash, 0).catch(() => {});
    }
  }

  res.json({
    ok: true,
    notifyNewVisits: getConfigValue('notify_new_visits', '0') === '1',
    visitantes,
    eventos
  });
});

apiRouter.post('/admin/visitas/notify-toggle', requireAdmin, (req, res) => {
  const active = Boolean(req.body && req.body.active);
  setConfigValue('notify_new_visits', active ? '1' : '0');
  res.json({ ok: true, notifyNewVisits: active });
});

apiRouter.post('/admin/visitas/nombre', requireAdmin, (req, res) => {
  const visitorHash = String(req.body?.visitorHash || '').trim();
  const nombre = String(req.body?.nombre || '').trim().slice(0, 80);
  if (!visitorHash) {
    return res.status(400).json({ ok: false, error: 'Falta visitorHash' });
  }
  db.prepare('UPDATE visitas SET nombre = ? WHERE visitor_hash = ?').run(nombre, visitorHash);
  res.json({ ok: true, visitorHash, nombre });
});

// Endpoints de Administración (Panel Pastoral)
apiRouter.post('/admin/login', (req, res) => {
  const password = (req.body && req.body.password) || '';
  if (!checkPassword(password)) {
    return res.status(401).json({ ok: false, error: 'Contraseña incorrecta.' });
  }
  res.json({ ok: true });
});

apiRouter.get('/admin/oraciones', requireAdmin, (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const estado = String(req.query.estado || '').trim();
  const tipo = String(req.query.tipo || '').trim();

  const where = [];
  const params = [];
  if (estado && ['recibida', 'orando', 'respondida'].includes(estado)) {
    where.push('estado = ?');
    params.push(estado);
  }
  if (tipo && ['peticion', 'salvacion'].includes(tipo)) {
    where.push('tipo = ?');
    params.push(tipo);
  }

  const sqlWhere = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, amen_count, notas_pastorales, created_at
       FROM oraciones ${sqlWhere} ORDER BY id DESC LIMIT ?`
    )
    .all(...params, limit);

  res.json({ ok: true, ...getStats(), oraciones: rows });
});

apiRouter.patch('/admin/oracion/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }
  const existing = db.prepare('SELECT id FROM oraciones WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ ok: false, error: 'Oración no encontrada.' });
  }

  const body = req.body || {};
  const updates = [];
  const params = [];

  if (body.estado !== undefined) {
    const estado = String(body.estado).trim();
    if (!['recibida', 'orando', 'respondida'].includes(estado)) {
      return res.status(400).json({ ok: false, error: 'Estado inválido.' });
    }
    updates.push('estado = ?');
    params.push(estado);
  }
  if (body.publica !== undefined) {
    updates.push('publica = ?');
    params.push(body.publica ? 1 : 0);
  }
  if (body.notas_pastorales !== undefined) {
    updates.push('notas_pastorales = ?');
    params.push(String(body.notas_pastorales).trim().slice(0, 1000));
  }

  if (updates.length === 0) {
    return res.status(400).json({ ok: false, error: 'Nada que actualizar.' });
  }

  params.push(id);
  db.prepare(`UPDATE oraciones SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  const oracion = db
    .prepare(
      'SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, amen_count, notas_pastorales, created_at FROM oraciones WHERE id = ?'
    )
    .get(id);
  res.json({ ok: true, oracion });
});

apiRouter.delete('/admin/oracion/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }
  const result = db.prepare('DELETE FROM oraciones WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Oración no encontrada.' });
  }
  res.json({ ok: true });
});

apiRouter.get('/admin/config', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER),
    telegramChatId: getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID),
    hasTelegramToken: Boolean(getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN)),
    ministerioNombre: getConfigValue('ministerio_nombre', 'Pulso de Fe')
  });
});

apiRouter.put('/admin/config', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (body.whatsappNumber !== undefined) {
    setConfigValue('whatsapp_number', String(body.whatsappNumber).replace(/\D/g, '').slice(0, 20));
  }
  if (body.telegramChatId !== undefined) {
    setConfigValue('telegram_chat_id', String(body.telegramChatId).trim().slice(0, 64));
  }
  if (body.telegramBotToken !== undefined && String(body.telegramBotToken).trim() !== '') {
    setConfigValue('telegram_bot_token', String(body.telegramBotToken).trim().slice(0, 128));
  }
  if (body.ministerioNombre !== undefined && String(body.ministerioNombre).trim() !== '') {
    setConfigValue('ministerio_nombre', String(body.ministerioNombre).trim().slice(0, 80));
  }
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER),
    telegramChatId: getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID),
    hasTelegramToken: Boolean(getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN)),
    ministerioNombre: getConfigValue('ministerio_nombre', 'Pulso de Fe')
  });
});

apiRouter.post('/admin/test-telegram', requireAdmin, async (_req, res) => {
  try {
    const result = await notifyTelegram('🕊️ <b>Prueba de conexión — Pulso de Fe</b>\nLas notificaciones de peticiones de oración están activas.');
    if (!result.sent) {
      return res.status(400).json({ ok: false, error: 'Configura primero el Bot Token y el Chat ID de Telegram.' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(502).json({ ok: false, error: `Error de Telegram: ${err.message}` });
  }
});

// --- Agente de Actualización Diaria y Editor IA ---
function getTodayKeyCR() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date());
}

function extractJsonBlock(raw) {
  const cleaned = String(raw || '').trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fence ? fence[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function generateDailyAgentContent(force = false) {
  const today = getTodayKeyCR();
  const savedDate = getConfigValue('daily_agent_date', '');
  const savedJson = getConfigValue('daily_agent_json', '');
  if (!force && savedDate === today && savedJson) {
    try {
      return JSON.parse(savedJson);
    } catch {}
  }
  const prompt = `Genera el contenido cristiano evangélico para hoy (${today}).
Responde ÚNICAMENTE con un JSON válido (sin texto extra) con estas claves exactas:
{
  "versiculo": "Texto bíblico fiel en español (Reina-Valera 1960)",
  "cita": "Libro capítulo:versículo",
  "reflexion": "Reflexión pastoral breve, cálida y práctica de 2 a 3 oraciones.",
  "oracion": "Oración corta de 2 oraciones."
}`;
  const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 20000);
  const parsed = extractJsonBlock(raw);
  if (!parsed || !parsed.versiculo || !parsed.cita) {
    throw new Error('El agente no devolvió un JSON válido para el devocional diario');
  }
  const record = {
    date: today,
    versiculo: String(parsed.versiculo).trim(),
    cita: String(parsed.cita).trim(),
    reflexion: String(parsed.reflexion || '').trim(),
    oracion: String(parsed.oracion || '').trim(),
    updatedAt: new Date().toISOString()
  };
  setConfigValue('daily_agent_date', today);
  setConfigValue('daily_agent_json', JSON.stringify(record));
  return record;
}

apiRouter.get('/daily-agent', async (_req, res) => {
  try {
    const raw = getConfigValue('daily_agent_json', '');
    if (raw) {
      return res.json({ ok: true, daily: JSON.parse(raw) });
    }
    const daily = await generateDailyAgentContent(false);
    return res.json({ ok: true, daily });
  } catch (err) {
    return res.json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/daily-agent/refresh', requireAdmin, async (_req, res) => {
  try {
    const daily = await generateDailyAgentContent(true);
    res.json({ ok: true, daily });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/agent-edit', requireAdmin, async (req, res) => {
  const instruction = String((req.body && req.body.instruction) || '').trim();
  if (!instruction || instruction.length < 4) {
    return res.status(400).json({ ok: false, error: 'Escribe una instrucción clara para el agente.' });
  }
  try {
    const htmlPath = path.join(__dirname, 'index.html');
    const html = fs.readFileSync(htmlPath, 'utf8');
    const bodyOnly = html.slice(0, html.indexOf('<script>'));
    const editPrompt = `Eres un agente editor experto de HTML/Tailwind para el sitio cristiano "Pulso de Fe".
INSTRUCCIÓN DEL ADMINISTRADOR: "${instruction}"

A continuación tienes el HTML visible del sitio (antes de los <script>):
\`\`\`html
${bodyOnly.slice(0, 38000)}
\`\`\`

Devuelve ÚNICAMENTE un JSON válido con reemplazos exactos y quirúrgicos sobre el HTML:
{
  "summary": "Resumen corto en español de lo que se cambió",
  "replacements": [
    {
      "target": "Fragmento EXACTO tal como aparece en el HTML",
      "replacement": "Nuevo fragmento HTML"
    }
  ]
}
Reglas:
- Cada "target" debe coincidir carácter por carácter con el HTML original y ser único.
- No borres IDs importantes ni rompas la estructura HTML.`;

    const raw = await askGemini([{ role: 'user', parts: [{ text: editPrompt }] }], 'Responde solo con JSON válido.', 30000);
    const parsed = extractJsonBlock(raw);
    if (!parsed || !Array.isArray(parsed.replacements) || parsed.replacements.length === 0) {
      return res.status(422).json({ ok: false, error: 'El agente no pudo generar cambios válidos. Intenta ser más específico.' });
    }

    let updatedHtml = html;
    let appliedCount = 0;
    for (const r of parsed.replacements) {
      if (r && typeof r.target === 'string' && typeof r.replacement === 'string' && r.target.length > 0) {
        if (updatedHtml.includes(r.target)) {
          updatedHtml = updatedHtml.replace(r.target, r.replacement);
          appliedCount += 1;
        }
      }
    }

    if (appliedCount === 0) {
      return res.status(422).json({ ok: false, error: 'No coincidió ningún fragmento exacto para editar. Intenta describir el texto exacto a cambiar.' });
    }

    fs.writeFileSync(path.join(DATA_DIR, 'index.html.bak'), html, 'utf8');
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');
    res.json({ ok: true, summary: parsed.summary || 'Sitio actualizado', appliedCount });
  } catch (err) {
    res.status(502).json({ ok: false, error: `Error del agente editor: ${err.message}` });
  }
});

apiRouter.post('/admin/agent-revert', requireAdmin, (_req, res) => {
  const bakPath = path.join(DATA_DIR, 'index.html.bak');
  const htmlPath = path.join(__dirname, 'index.html');
  if (!fs.existsSync(bakPath)) {
    return res.status(404).json({ ok: false, error: 'No hay respaldo previo para revertir.' });
  }
  fs.copyFileSync(bakPath, htmlPath);
  res.json({ ok: true, summary: 'Se restauró la versión anterior de index.html.' });
});

const WA_GROUPS_PATH = path.join(DATA_DIR, 'whatsapp-grupos.json');

function readWaGroups() {
  if (!fs.existsSync(WA_GROUPS_PATH)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(WA_GROUPS_PATH, 'utf8'));
    return Array.isArray(data.jids) ? data.jids.map((s) => String(s).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

apiRouter.get('/admin/whatsapp-grupos', requireAdmin, (_req, res) => {
  res.json({ ok: true, jids: readWaGroups() });
});

apiRouter.post('/admin/whatsapp-grupos', requireAdmin, (req, res) => {
  const raw = Array.isArray(req.body?.jids)
    ? req.body.jids
    : String(req.body?.jids || '').split(/[\n,;]+/);
  const jids = raw
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .map((s) => (s.includes('@') ? s : `${s.replace(/\D/g, '')}@s.whatsapp.net`))
    .filter((s) => s.length > 10);
  fs.writeFileSync(WA_GROUPS_PATH, JSON.stringify({ jids }, null, 2), 'utf8');
  res.json({ ok: true, jids });
});

apiRouter.post('/admin/whatsapp-send-daily', requireAdmin, async (_req, res) => {
  const jids = readWaGroups();
  if (!jids.length) {
    return res.status(400).json({ ok: false, error: 'No hay números o grupos configurados para WhatsApp.' });
  }
  const p = getDailyPromesa();
  const text = [
    '📖 *Versículo del Día — Pulso de Fe*',
    '',
    `_"${p.rv || ''}"_`,
    `— *${p.cita || 'Palabra de Dios'}* (RV1960)`,
    '',
    '🙏 Lee la Biblia y pide oración en: https://pulsodefe.auraflowtech.lat'
  ].join('\n');

  const wabotUrl = process.env.WABOT_URL || 'http://127.0.0.1:8001';
  let sent = 0;
  let failed = 0;
  for (const jid of jids) {
    try {
      const r = await fetch(`${wabotUrl}/api/chat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jid, text })
      });
      if (r.ok) sent++;
      else failed++;
    } catch {
      failed++;
    }
  }
  res.json({ ok: true, sent, failed, total: jids.length });
});

apiRouter.post('/admin/telegram-broadcast', requireAdmin, async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 3500);
  if (!text) {
    return res.status(400).json({ ok: false, error: 'Escribe el mensaje para difundir.' });
  }
  const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
  if (!token) {
    return res.status(400).json({ ok: false, error: 'El bot de Telegram no está configurado.' });
  }
  const subs = db.prepare('SELECT chat_id FROM tg_suscriptores WHERE active = 1').all();
  let sent = 0;
  let failed = 0;
  for (const s of subs) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: s.chat_id, text })
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.ok) sent++;
      else failed++;
    } catch {
      failed++;
    }
  }
  res.json({ ok: true, sent, failed, total: subs.length });
});

apiRouter.post('/admin/banner', requireAdmin, (req, res) => {
  const active = Boolean(req.body?.active);
  const text = String(req.body?.text || '').trim().slice(0, 280);
  setConfigValue('live_banner_active', active ? '1' : '0');
  setConfigValue('live_banner_text', text);
  res.json({ ok: true, bannerActive: active, bannerText: text });
});

apiRouter.post('/admin/live-stream', requireAdmin, (req, res) => {
  const active = Boolean(req.body?.active);
  const title = String(req.body?.title || '').trim().slice(0, 160);
  const url = String(req.body?.url || '').trim().slice(0, 500);
  setConfigValue('live_stream_active', active ? '1' : '0');
  setConfigValue('live_stream_title', title);
  setConfigValue('live_stream_url', url);
  res.json({ ok: true, liveActive: active, liveTitle: title, liveUrl: url });
});

apiRouter.get('/admin/system-status', requireAdmin, async (_req, res) => {
  const tgRow = db.prepare('SELECT COUNT(*) AS c FROM tg_suscriptores WHERE active = 1').get();
  let wabotOnline = false;
  try {
    const r = await fetch(process.env.WABOT_URL || 'http://127.0.0.1:8001', { signal: AbortSignal.timeout(1500) });
    wabotOnline = r.ok || r.status < 500;
  } catch {}
  res.json({
    ok: true,
    telegramSubscribers: tgRow?.c || 0,
    aiEnabled: Boolean(GEMINI_API_KEY),
    wabotOnline,
    uptimeSeconds: Math.floor(process.uptime())
  });
});

const bibleCache = new Map();
const ALLOWED_BIBLE_VERSIONS = new Set(['RV1960', 'NTV', 'LBLA', 'RV2004', 'BTX3', 'PDT', 'NTBT', 'KJV', 'NKJV', 'ESV', 'NLT']);

apiRouter.get('/biblia-audio', async (req, res) => {
  const rawText = String(req.query.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
  const lang = req.query.lang === 'en' ? 'en' : 'es';
  if (!rawText) return res.status(400).json({ ok: false, error: 'Texto requerido.' });
  try {
    const words = rawText.split(' ');
    const chunks = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 180) {
        if (cur) chunks.push(cur.trim());
        cur = w;
      } else {
        cur = cur ? cur + ' ' + w : w;
      }
    }
    if (cur) chunks.push(cur.trim());

    const buffers = [];
    for (const chunk of chunks) {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${lang}&client=tw-ob`;
      const resp = await fetch(ttsUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(8000)
      });
      if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
      buffers.push(Buffer.from(await resp.arrayBuffer()));
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(Buffer.concat(buffers));
  } catch (err) {
    res.status(502).json({ ok: false, error: 'No se pudo generar el audio: ' + err.message });
  }
});

apiRouter.get('/testimonios', (_req, res) => {
  const rows = db.prepare('SELECT id, nombre, ciudad, titulo, mensaje, created_at FROM testimonios WHERE aprobado = 1 ORDER BY id DESC LIMIT 12').all();
  res.json({ ok: true, testimonios: rows });
});

apiRouter.post('/testimonios', async (req, res) => {
  const nombre = String(req.body.nombre || '').trim().slice(0, 80) || 'Hermano/a en Cristo';
  const ciudad = String(req.body.ciudad || '').trim().slice(0, 80);
  const titulo = String(req.body.titulo || '').trim().slice(0, 100);
  const mensaje = String(req.body.mensaje || '').trim().slice(0, 1200);
  if (mensaje.length < 10) {
    return res.status(400).json({ ok: false, error: 'Escribe tu testimonio (mínimo 10 caracteres).' });
  }
  const now = new Date().toISOString();
  const info = db.prepare('INSERT INTO testimonios (nombre, ciudad, titulo, mensaje, aprobado, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(
    nombre, ciudad, titulo, mensaje, now
  );
  notifyTelegram(
    `✨ <b>Nuevo Testimonio (pendiente de aprobar)</b>\n` +
    `<b>Nombre:</b> ${escapeHtml(nombre)}${ciudad ? ` (${escapeHtml(ciudad)})` : ''}\n` +
    (titulo ? `<b>Resumen:</b> ${escapeHtml(titulo)}\n` : '') +
    `<b>Testimonio:</b> ${escapeHtml(mensaje)}`
  ).catch(() => {});
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

apiRouter.get('/admin/testimonios', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT id, nombre, ciudad, titulo, mensaje, aprobado, created_at FROM testimonios ORDER BY id DESC LIMIT 100').all();
  res.json({ ok: true, testimonios: rows });
});

apiRouter.patch('/admin/testimonios/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const aprobado = req.body.aprobado ? 1 : 0;
  db.prepare('UPDATE testimonios SET aprobado = ? WHERE id = ?').run(aprobado, id);
  res.json({ ok: true });
});

apiRouter.delete('/admin/testimonios/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM testimonios WHERE id = ?').run(id);
  res.json({ ok: true });
});

apiRouter.get('/biblia-buscar/:version', async (req, res) => {
  const version = String(req.params.version || '').toUpperCase();
  const q = String(req.query.q || '').trim().slice(0, 80);
  if (!ALLOWED_BIBLE_VERSIONS.has(version) || q.length < 2) {
    return res.status(400).json({ ok: false, error: 'Búsqueda inválida.' });
  }
  try {
    const resp = await fetch(`https://bolls.life/v2/find/${version}?search=${encodeURIComponent(q)}`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const results = (data.results || []).slice(0, 25);
    res.json({ ok: true, results });
  } catch (err) {
    res.status(502).json({ ok: false, error: 'Error buscando en la Biblia: ' + err.message });
  }
});

apiRouter.get('/biblia/:version/:book/:chapter', async (req, res) => {
  const version = String(req.params.version || '').toUpperCase();
  const book = Number(req.params.book);
  const chapter = Number(req.params.chapter);
  if (!ALLOWED_BIBLE_VERSIONS.has(version) || !Number.isInteger(book) || book < 1 || book > 66 || !Number.isInteger(chapter) || chapter < 1 || chapter > 150) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  const cacheKey = `${version}:${book}:${chapter}`;
  if (bibleCache.has(cacheKey)) {
    return res.json({ ok: true, verses: bibleCache.get(cacheKey), cached: true });
  }
  try {
    const resp = await fetch(`https://bolls.life/get-text/${version}/${book}/${chapter}/`, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const verses = await resp.json();
    if (!Array.isArray(verses) || !verses.length) throw new Error('Capítulo vacío');
    if (bibleCache.size > 300) {
      const firstKey = bibleCache.keys().next().value;
      bibleCache.delete(firstKey);
    }
    bibleCache.set(cacheKey, verses);
    res.json({ ok: true, verses });
  } catch (err) {
    res.status(502).json({ ok: false, error: 'Error consultando la Biblia: ' + err.message });
  }
});

const CHRISTIAN_KEYWORDS = /(cristian|adoraci|alabanz|gospel|worship|jesus|jesús|dios|salmo|biblia|miel san marcos|marcos witt|jesus adrian|barak|montesanto|christine d|un corazon|un corazón|danilo montero|marcela gandara|alex campos|redimi2|elevation|hillsong|generacion 12|generación 12|evan craft|roberto orellana|kairoi|talles)/i;
const musicSearchCache = new Map();

function collectYouTubeVideos(node, out, seen) {
  if (!node || typeof node !== 'object' || out.length >= 16) return;
  if (node.videoRenderer && node.videoRenderer.videoId) {
    const v = node.videoRenderer;
    if (!seen.has(v.videoId)) {
      seen.add(v.videoId);
      const title = (v.title && v.title.runs && v.title.runs.map((r) => r.text).join('')) || '';
      const channel = (v.ownerText && v.ownerText.runs && v.ownerText.runs.map((r) => r.text).join('')) || '';
      const duration = (v.lengthText && v.lengthText.simpleText) || '';
      if (title) {
        out.push({
          id: v.videoId,
          title,
          channel,
          duration,
          thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
        });
      }
    }
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      collectYouTubeVideos(item, out, seen);
      if (out.length >= 16) break;
    }
  } else {
    for (const key of Object.keys(node)) {
      collectYouTubeVideos(node[key], out, seen);
      if (out.length >= 16) break;
    }
  }
}

apiRouter.get('/musica', async (req, res) => {
  const rawQ = String(req.query.q || '').trim().slice(0, 120);
  const baseQ = rawQ || 'adoracion cristiana';
  const scopedQ = CHRISTIAN_KEYWORDS.test(baseQ) ? baseQ : `${baseQ} musica cristiana`;
  const cacheKey = scopedQ.toLowerCase();
  const cached = musicSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
    return res.json({ ok: true, query: scopedQ, videos: cached.videos, cached: true });
  }
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(scopedQ)}&hl=es`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' },
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const html = await resp.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (!match) throw new Error('No se pudo leer resultados');
    const data = JSON.parse(match[1]);
    const videos = [];
    collectYouTubeVideos(data, videos, new Set());
    if (musicSearchCache.size > 100) {
      musicSearchCache.delete(musicSearchCache.keys().next().value);
    }
    musicSearchCache.set(cacheKey, { ts: Date.now(), videos });
    res.json({ ok: true, query: scopedQ, videos });
  } catch (err) {
    res.status(502).json({ ok: false, error: 'Error buscando alabanzas: ' + err.message });
  }
});

apiRouter.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Endpoint no encontrado.' });
});

app.use('/api', apiRouter);
app.use('/evangelista/api', apiRouter);

const imgDir = path.join(__dirname, 'img');
app.use('/img', express.static(imgDir, { maxAge: '7d' }));
app.use('/evangelista/img', express.static(imgDir, { maxAge: '7d' }));

const indexFile = path.join(__dirname, 'index.html');
const panelFile = path.join(__dirname, 'panel.html');
const bibliaFile = path.join(__dirname, 'biblia.html');
const alabanzaFile = path.join(__dirname, 'alabanza.html');
const oracionAnsiedadFile = path.join(__dirname, 'oracion-ansiedad.html');
const oracionFamiliaFile = path.join(__dirname, 'oracion-familia.html');
const oracionMananaFile = path.join(__dirname, 'oracion-manana.html');
const privacidadFile = path.join(__dirname, 'privacidad.html');

app.get(['/manifest.json', '/evangelista/manifest.json'], (req, res) => {
  const isSub = req.path.startsWith('/evangelista');
  const startUrl = isSub ? '/evangelista/' : '/';
  const iconSrc = isSub ? '/evangelista/img/icon-pulsodefe.jpg' : '/img/icon-pulsodefe.jpg';
  res.json({
    name: 'Pulso de Fe — Evangelista Santiago Delgado',
    short_name: 'Pulso de Fe',
    description: 'Palabra de Dios, Biblia Online, Alabanza y Peticiones de Oración.',
    start_url: startUrl,
    scope: startUrl,
    display: 'standalone',
    background_color: '#020617',
    theme_color: '#0f172a',
    icons: [
      { src: iconSrc, sizes: '192x192', type: 'image/jpeg' },
      { src: iconSrc, sizes: '512x512', type: 'image/jpeg' }
    ]
  });
});

app.get(['/sw.js', '/evangelista/sw.js'], (_req, res) => {
  res.type('application/javascript').send(`self.addEventListener('install', () => self.skipWaiting());\nself.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));\nself.addEventListener('fetch', (e) => { if (e.request.method === 'GET') e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });\n`);
});

app.get(['/oracion-ansiedad', '/oracion-ansiedad/', '/evangelista/oracion-ansiedad', '/evangelista/oracion-ansiedad/'], (req, res) => {
  recordVisit(req, '/oracion-ansiedad');
  res.sendFile(oracionAnsiedadFile);
});

app.get(['/oracion-familia', '/oracion-familia/', '/evangelista/oracion-familia', '/evangelista/oracion-familia/'], (req, res) => {
  recordVisit(req, '/oracion-familia');
  res.sendFile(oracionFamiliaFile);
});

app.get(['/oracion-manana', '/oracion-manana/', '/evangelista/oracion-manana', '/evangelista/oracion-manana/'], (req, res) => {
  recordVisit(req, '/oracion-manana');
  res.sendFile(oracionMananaFile);
});

const EXTRA_PRAYER_GUIDES = {
  'oracion-sanidad': {
    titulo: 'Oración por Sanidad y Salud',
    badge: 'Sanidad Integral',
    versiculo: '«Mas yo haré venir sanidad para ti, y sanaré tus heridas, dice Jehová.» — Jeremías 30:17',
    intro: 'Cuando el cuerpo o el alma atraviesan enfermedad o dolor, Jesús sigue siendo el Médico por excelencia.',
    oracion: '«Padre Celestial, pongo mi salud y mi cuerpo en tus manos. Toca cada célula, órgano y pensamiento con tu poder sanador. Da sabiduría a los médicos y paz a mi corazón para confiar en tu fidelidad. En el nombre de Jesús, Amén.»',
    pasos: ['Lee en voz alta Salmos 103:2-5.', 'Entrega el diagnóstico y el temor a Dios.', 'Agradece por su presencia constante contigo.']
  },
  'oracion-trabajo': {
    titulo: 'Oración por Provisión y Trabajo',
    badge: 'Provisión Fiel',
    versiculo: '«Mi Dios, pues, suplirá todo lo que os falta conforme a sus riquezas en gloria en Cristo Jesús.» — Filipenses 4:19',
    intro: 'Dios conoce tus necesidades económicas, tus proyectos y el sustento de tu hogar.',
    oracion: '«Señor, tú eres mi Pastor y mi Proveedor. Abre puertas de empleo, clientes y oportunidades justas. Bendice el fruto de mis manos, dame sabiduría para administrar bien y quita toda angustia financiera. Amén.»',
    pasos: ['Agradece por lo que hoy tienes.', 'Presenta con claridad tu necesidad o proyecto.', 'Camina en obediencia y diligencia hoy.']
  },
  'oracion-noche': {
    titulo: 'Oración de la Noche y Descanso',
    badge: 'Descanso Seguro',
    versiculo: '«En paz me acostaré, y asimismo dormiré; porque solo tú, Jehová, me haces vivir confiado.» — Salmos 4:8',
    intro: 'Antes de dormir, suelta las cargas del día y descansa bajo el cuidado de Dios.',
    oracion: '«Señor Jesús, gracias por acompañarme en este día. Perdona mis faltas, calma mi mente de toda preocupación y cubre mi hogar con tu paz mientras dormimos. Mañana renovaré mis fuerzas en ti. Amén.»',
    pasos: ['Perdona a quien te haya ofendido hoy.', 'Entrega los pendientes de mañana a Dios.', 'Respira profundo y descansa en Salmos 91.']
  },
  'oracion-proteccion': {
    titulo: 'Oración de Protección y Cobertura',
    badge: 'Refugio del Altísimo',
    versiculo: '«El que habita al abrigo del Altísimo morará bajo la sombra del Omnipotente.» — Salmos 91:1',
    intro: 'Clama por la protección de Dios sobre tu vida, tus salidas, tu trabajo y tu familia.',
    oracion: '«Padre eterno, cubro mi vida, mi casa y a cada miembro de mi familia bajo tu protección. Líbranos de todo peligro, accidente, violencia o maldad. Envía tus ángeles alrededor nuestro hoy y siempre. Amén.»',
    pasos: ['Declara Salmos 121:7-8 sobre tu hogar.', 'Ora por el nombre de cada familiar.', 'Sal con fe y sin temor.']
  },
  'oracion-sabiduria': {
    titulo: 'Oración por Sabiduría y Decisiones',
    badge: 'Dirección Clara',
    versiculo: '«Fíate de Jehová de todo tu corazón, y no te apoyes en tu propia prudencia.» — Proverbios 3:5',
    intro: 'Cuando estés frente a una decisión importante, pide la guía clara del Espíritu Santo.',
    oracion: '«Señor, no quiero decidir por impulso ni por temor. Ilumina mi entendimiento, cierra las puertas que no me convienen y confirma con paz el camino que tú has preparado para mí. Amén.»',
    pasos: ['Silencia tu mente por un minuto.', 'Pide consejo bíblico y paz interior.', 'Da el primer paso en obediencia.']
  },
  'oracion-perdon': {
    titulo: 'Oración de Perdón y Libertad Interior',
    badge: 'Corazón Libre',
    versiculo: '«Cuanto está lejos el oriente del occidente, hizo alejar de nosotros nuestras rebeliones.» — Salmo 103:12',
    intro: 'El perdón sana el corazón, rompe cadenas de amargura y restaura la paz interior.',
    oracion: '«Señor Jesús, gracias por perdonar todos mis pecados en la cruz. Hoy también decido perdonar y soltar a quienes me hirieron. Sana mi corazón, quita todo rencor y lléname de tu amor. Amén.»',
    pasos: ['Recibe primero el perdón de Dios.', 'Entrega el nombre de quien te hirió.', 'Camina en libertad y paz.']
  }
};

app.get(
  Object.keys(EXTRA_PRAYER_GUIDES).flatMap((s) => [`/${s}`, `/${s}/`, `/evangelista/${s}`, `/evangelista/${s}/`]),
  (req, res) => {
    const slug = req.path.replace(/^\/evangelista\//, '/').replace(/\//g, '');
    const g = EXTRA_PRAYER_GUIDES[slug];
    if (!g) return res.status(404).send('Guía no encontrada');
    recordVisit(req, `/${slug}`);
    const backHref = req.path.startsWith('/evangelista') ? '/evangelista/#oracion-contacto' : '/#oracion-contacto';
    const canonicalUrl = `https://pulsodefe.auraflowtech.lat/${slug}`;
    const descMeta = `${g.titulo} en Pulso de Fe: ${g.intro} ${g.versiculo}`;
    res.type('html').send(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${g.titulo} | Pulso de Fe — Evangelista Santiago Delgado</title><meta name="description" content="${escapeHtml(descMeta)}"><meta name="robots" content="index, follow"><link rel="canonical" href="${canonicalUrl}"><meta property="og:site_name" content="Pulso de Fe"><meta property="og:title" content="${escapeHtml(g.titulo)} | Pulso de Fe"><meta property="og:description" content="${escapeHtml(g.intro)}"><meta property="og:url" content="${canonicalUrl}"><meta property="og:image" content="https://pulsodefe.auraflowtech.lat/img/hero-pulsodefe.jpg"><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-slate-950 text-slate-200 min-h-screen flex items-center justify-center p-6"><main class="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-10 space-y-6 shadow-2xl"><span class="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">${g.badge} · Pulso de Fe</span><h1 class="text-3xl sm:text-4xl font-serif font-bold text-white">${g.titulo}</h1><p class="text-slate-300 leading-relaxed">${g.intro}</p><blockquote class="italic text-amber-300 border-l-2 border-amber-500 pl-4 py-1">${g.versiculo}</blockquote><div class="p-5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2"><h2 class="text-sm font-bold uppercase tracking-wider text-amber-400">Oración Guiada</h2><p class="italic text-slate-200 leading-relaxed">${g.oracion}</p></div><div class="space-y-2"><h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Pasos para hoy</h3><ul class="list-disc list-inside text-sm text-slate-300 space-y-1">${g.pasos.map((p) => `<li>${p}</li>`).join('')}</ul></div><div class="pt-4 border-t border-slate-800 flex flex-wrap gap-3 justify-between items-center"><a href="${backHref}" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">← Volver a Pulso de Fe</a><a href="https://www.youtube.com/@PulsodeFe-ofc" target="_blank" rel="noopener" class="text-xs text-rose-400 hover:text-rose-300 font-semibold">▶️ YouTube @PulsodeFe-ofc</a></div></main></body></html>`);
  }
);

app.get(['/privacidad', '/privacidad/', '/evangelista/privacidad', '/evangelista/privacidad/'], (_req, res) => {
  res.sendFile(privacidadFile);
});

app.get(['/robots.txt', '/evangelista/robots.txt'], (req, res) => {
  const baseUrl = `https://${req.get('host') || 'pulsodefe.auraflowtech.lat'}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /panel\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

app.get(['/sitemap.xml', '/evangelista/sitemap.xml'], (req, res) => {
  const baseUrl = `https://${req.get('host') || 'pulsodefe.auraflowtech.lat'}`;
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    '/',
    '/biblia',
    '/alabanza',
    '/oracion-ansiedad',
    '/oracion-familia',
    '/oracion-manana',
    ...Object.keys(EXTRA_PRAYER_GUIDES).map((k) => `/${k}`)
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${baseUrl}${u}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>${u === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n')}\n</urlset>`;
  res.type('application/xml').send(xml);
});

app.get(['/alabanza', '/alabanza/', '/evangelista/alabanza', '/evangelista/alabanza/'], (req, res) => {
  recordVisit(req, '/alabanza');
  res.sendFile(alabanzaFile);
});

app.get(['/biblia', '/biblia/', '/evangelista/biblia', '/evangelista/biblia/'], (req, res) => {
  recordVisit(req, '/biblia');
  res.sendFile(bibliaFile);
});

app.get(['/panel', '/panel/', '/evangelista/panel', '/evangelista/panel/'], (_req, res) => {
  res.sendFile(panelFile);
});

app.get(['/', '/evangelista', '/evangelista/'], (req, res) => {
  recordVisit(req, '/');
  res.sendFile(indexFile);
});

app.listen(PORT, HOST, () => {
  console.log(`sitio-evangelizacion server listening on http://${HOST}:${PORT}`);
  generateDailyAgentContent(false).catch((err) => console.warn('Daily agent init:', err.message));
  setInterval(() => {
    generateDailyAgentContent(false).catch((err) => console.warn('Daily agent cron:', err.message));
  }, 6 * 60 * 60 * 1000);
  startTelegramBot({
    db,
    getConfigValue,
    setConfigValue,
    askGemini,
    notifyTelegram,
    checkPassword,
    getStats,
    escapeHtml,
    plan7Dias: PLAN_7_DIAS,
    pastoralPrompt: PASTORAL_SYSTEM_PROMPT,
    siteUrl: getConfigValue('site_url', process.env.SITE_URL)
  });
});
