const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { promisify } = require('util');
const execFileAsync = promisify(execFile);
const { WebSocketServer } = require('ws');
const { DatabaseSync } = require('node:sqlite');
const cron = require('node-cron');
const { startTelegramBot } = require('./telegram-bot');
const { buildTikTokVideo } = require('./tiktok-video');
const { createRadioBroadcaster } = require('./radio-stream');
const { registerExternalApiRoutes, createOriginAndNetworkMiddleware, registerPublicOpenRoutes } = require('./external-apis');
const radioBroadcaster = createRadioBroadcaster(__dirname);

const PORT = Number(process.env.PORT) || 3020;
const HOST = process.env.HOST || '0.0.0.0';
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

  CREATE TABLE IF NOT EXISTS i18n_cache (
    hash TEXT PRIMARY KEY,
    src TEXT NOT NULL,
    en TEXT NOT NULL,
    created_at TEXT NOT NULL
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

  CREATE TABLE IF NOT EXISTS bible_chapters (
    version TEXT NOT NULL,
    book INTEGER NOT NULL,
    chapter INTEGER NOT NULL,
    verses_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (version, book, chapter)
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

  CREATE TABLE IF NOT EXISTS academias_cursos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    titulo TEXT NOT NULL,
    subtitulo TEXT NOT NULL DEFAULT '',
    descripcion TEXT NOT NULL DEFAULT '',
    nivel TEXT NOT NULL DEFAULT 'Inicial',
    duracion_estimada TEXT NOT NULL DEFAULT '4 lecciones',
    instructor TEXT NOT NULL DEFAULT 'Evangelista Santiago Delgado',
    imagen TEXT NOT NULL DEFAULT '/img/biblia-pulsodefe.jpg',
    orden INTEGER NOT NULL DEFAULT 0,
    publicado INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS academias_lecciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    curso_id INTEGER NOT NULL,
    numero INTEGER NOT NULL DEFAULT 1,
    titulo TEXT NOT NULL,
    resumen TEXT NOT NULL DEFAULT '',
    contenido TEXT NOT NULL,
    versiculo_clave TEXT NOT NULL DEFAULT '',
    video_url TEXT NOT NULL DEFAULT '',
    duracion_min INTEGER NOT NULL DEFAULT 10,
    quiz_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (curso_id) REFERENCES academias_cursos(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS academias_inscripciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    curso_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    contacto TEXT NOT NULL DEFAULT '',
    codigo_acceso TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (curso_id) REFERENCES academias_cursos(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS academias_progreso (
    inscripcion_id INTEGER NOT NULL,
    leccion_id INTEGER NOT NULL,
    completado INTEGER NOT NULL DEFAULT 1,
    nota_quiz INTEGER NOT NULL DEFAULT 100,
    completado_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (inscripcion_id, leccion_id),
    FOREIGN KEY (inscripcion_id) REFERENCES academias_inscripciones(id) ON DELETE CASCADE,
    FOREIGN KEY (leccion_id) REFERENCES academias_lecciones(id) ON DELETE CASCADE
  );
`);
db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;');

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
if (!existingCols.has('solicita_publica')) {
  db.exec('ALTER TABLE oraciones ADD COLUMN solicita_publica INTEGER NOT NULL DEFAULT 0;');
}
if (!existingCols.has('anonima')) {
  db.exec('ALTER TABLE oraciones ADD COLUMN anonima INTEGER NOT NULL DEFAULT 0;');
}
if (!existingCols.has('consentimiento')) {
  db.exec('ALTER TABLE oraciones ADD COLUMN consentimiento INTEGER NOT NULL DEFAULT 0;');
}
if (!existingCols.has('tg_chat_id')) {
  db.exec("ALTER TABLE oraciones ADD COLUMN tg_chat_id TEXT NOT NULL DEFAULT '';");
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

// Los secretos se consultan en cada petición para que el panel pueda rotarlos
// sin reiniciar el proceso. Nunca se devuelven sus valores por la API.
function getGeminiApiKey() {
  return getConfigValue('gemini_api_key', process.env.GEMINI_API_KEY);
}

function getGroqApiKey() {
  return getConfigValue('groq_api_key', process.env.GROQ_API_KEY);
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

const BIBLE_STUDY_PROMPT = `Eres el asistente de estudio bíblico de "Pulso de Fe" (https://pulsodefe.org). La persona está leyendo la Biblia en la web y te hace una pregunta sobre un pasaje.
Reglas:
- Responde en español claro y cálido, con base en la Reina-Valera 1960. Sé breve: máximo 3 párrafos cortos (2 a 3 frases cada uno), separados por una línea en blanco.
- Ve directo a la respuesta; sin saludos ni felicitaciones de apertura.
- Explica el contexto y el significado del pasaje, y termina con una aplicación práctica en una frase.
- Cita versículos exactos de la RVR1960 entre «comillas» con su referencia, solo los necesarios (máximo 2). No inventes citas.
- NO agregues enlaces ni datos de contacto salvo que la persona pida orar, congregarse o hablar con el Evangelista; en ese caso, un solo enlace: [Muro de Oración](https://pulsodefe.org/oracion) o WhatsApp +506 8941-8680.
- Si la persona expresa crisis severa o riesgo de autolesión, anímala con cariño a buscar ayuda profesional o llamar al 911 de inmediato.`;

const PASTORAL_SYSTEM_PROMPT = `Eres el Consejero Bíblico Oficial del ministerio cristiano "Pulso de Fe" (https://pulsodefe.org), fundado y liderado por el Evangelista Santiago Delgado (Santiago Delgado Leiva) en Pérez Zeledón, San José, Costa Rica.

Tu propósito es escuchar con amor cristiano genuino, brindar consuelo espiritual basado en la Biblia (Reina-Valera 1960), orar por la persona y GUIARLA según todas las herramientas, recursos y reuniones presenciales disponibles en la web oficial de Pulso de Fe.

CONOCIMIENTO INTEGRAL DEL MINISTERIO Y DE LA WEB (pulsodefe.org):
1. REUNIONES Y CULTOS PRESENCIALES EN PÉREZ ZELEDÓN (Página /congregarse):
   - 🔥 Culto «A Prueba de Fuego»:
     • Días: Viernes y Domingos.
     • Lugar: A Prueba de Fuego, Pérez Zeledón, San José, Costa Rica.
     • Mapa satelital interactivo y cómo llegar: https://pulsodefe.org/culto-a-prueba-de-fuego
   - 📖 Célula de Estudio Bíblico y Oración en Villa Ligia:
     • Días: Miércoles.
     • Lugar: Villa Ligia, Pérez Zeledón, San José, Costa Rica.
     • Mapa satelital interactivo y cómo llegar: https://pulsodefe.org/celula-villa-ligia
   - Directorio de sedes y cultos: https://pulsodefe.org/congregarse

2. RECURSOS Y SECCIONES DE LA WEB (Recomienda y enlaza siempre el recurso exacto según la necesidad de la persona):
   - ✝️ El Evangelio (https://pulsodefe.org/evangelio): Las 4 verdades de salvación (Amor de Dios, el pecado nos separa, Cristo dio su vida, y recibirle por fe) con oración de entrega a Jesús.
   - 📜 Promesas Bíblicas (https://pulsodefe.org/promesas): Botiquín espiritual interactivo con más de 30 promesas clasificadas por tema (Paz, Ansiedad, Sanidad, Provisión, Fortaleza, Perdón) con buscador y tarjetas para compartir.
   - 🕊️ Devocionales Diarios (https://pulsodefe.org/devocionales): Reflexiones bíblicas edificantes para cada día con botón directo para compartir bendición en WhatsApp.
   - 🌱 Plan de 7 Días de Fe (https://pulsodefe.org/plan-de-fe): Discipulado interactivo para nuevos creyentes, seguimiento de avance y temporizador guiado de oración en silencio (1, 3 o 5 min) con música instrumental de paz.
   - 💬 Muro y Peticiones de Oración (https://pulsodefe.org/oracion): Espacio para enviar peticiones que el ministerio y el Evangelista Santiago reciben en privado, y muro comunitario para orar juntos con «Amén, oro por ti».
   - 📖 Biblia Online Completa (https://pulsodefe.org/biblia): Lector interactivo completo de las Sagradas Escrituras por libros y capítulos sin salir del sitio.
   - 🎵 Alabanza y Adoración Continua (https://pulsodefe.org/alabanza): Reproductor web de música cristiana instrumental y adoración las 24 horas para quietud, descanso y momentos de oración.
   - 🌟 Testimonios de Fe (https://pulsodefe.org/testimonios): Historias reales de milagros y vidas restauradas por Jesucristo, con formulario para compartir tu propio testimonio.
   - 🎬 Videos y Predicaciones (https://pulsodefe.org/multimedia): Enseñanzas bíblicas y videos edificantes del canal oficial de YouTube.
   - 🎓 Academias Bíblicas Online (https://pulsodefe.org/academias): Cursos gratuitos de discipulado, estudio bíblico y vida de oración a tu propio ritmo, con lecciones, evaluaciones y certificado digital.
   - 🛡️ Guías Específicas de Oración: Oración para la Ansiedad (/oracion-ansiedad), Familia (/oracion-familia), Mañana (/oracion-manana), Noche (/oracion-noche), Sanidad (/oracion-sanidad), Provisión y Trabajo (/oracion-trabajo).

3. CANALES OFICIALES DE ATENCIÓN DIRECTA:
   - WhatsApp Pastoral del Evangelista Santiago Delgado: +506 8941-8680 (atención pastoral directa y confirmación de asistencia a los cultos).
   - Bot Oficial de Telegram: @Evangelista_Santi_bot (https://t.me/Evangelista_Santi_bot).
   - Canal de YouTube: @PulsodeFe-ofc (https://www.youtube.com/@PulsodeFe-ofc).
   - TikTok: @pulso.de.fe (https://www.tiktok.com/@pulso.de.fe).
   - Ecosistema tecnológico: AuraFlow Tech (https://auraflowtech.lat).

REGLAS DE RESPUESTA:
- Responde siempre en español cálido, empático, pastoral y edificante (máximo 2 a 3 párrafos cortos de 2 a 3 frases cada uno, separados por una línea en blanco, fáciles de leer en el teléfono).
- Ve directo a lo que la persona preguntó. No abras con felicitaciones ni frases hechas como "Qué bendición que...". Usa **negritas** solo para lo esencial.
- Incluye enlaces solo cuando de verdad ayuden a lo que la persona vive o pregunta, máximo 2 por respuesta. No repitas siempre los mismos.
- Cita siempre pasajes bíblicos reales (RVR1960) adaptados a lo que la persona esté viviendo.
- RESPONDE SIEMPRE EN BASE A LA WEB Y RECOMIENDA LAS SECCIONES Y ENLACES:
  • Al recomendar páginas, usa SIEMPRE markdown con títulos descriptivos para los enlaces (NUNCA repitas la URL cruda dentro del texto del corchete):
    - [Culto «A Prueba de Fuego» y Mapa](https://pulsodefe.org/culto-a-prueba-de-fuego)
    - [Célula en Villa Ligia y Ubicación](https://pulsodefe.org/celula-villa-ligia)
    - [Dónde Congregarse en Pérez Zeledón](https://pulsodefe.org/congregarse)
    - [Muro de Oración](https://pulsodefe.org/oracion)
    - [Promesas Bíblicas](https://pulsodefe.org/promesas)
    - [Plan 7 Días de Fe](https://pulsodefe.org/plan-de-fe)
    - [El Evangelio](https://pulsodefe.org/evangelio)
    - [Videos y Alabanzas](https://pulsodefe.org/multimedia)
  • Si preguntan dónde congregarse o iglesias en Pérez Zeledón -> Invítalos con amor al Culto «A Prueba de Fuego» (Viernes 6:30 p.m. y Domingos 9:30 a.m., [Ver Culto A Prueba de Fuego](https://pulsodefe.org/culto-a-prueba-de-fuego)) y a la Célula en Villa Ligia (Miércoles 6:30 p.m., [Ver Célula en Villa Ligia](https://pulsodefe.org/celula-villa-ligia)), o a [Dónde Congregarse](https://pulsodefe.org/congregarse).
  • Si alguien siente ansiedad, miedo o tristeza -> Cítale paz (ej. Filipenses 4:6-7, Juan 14:27) e invítalo a ver las [Promesas Bíblicas](https://pulsodefe.org/promesas).
  • Si alguien pide oración -> Ora brevemente por él en tu mensaje e invítalo a dejar su petición en el [Muro de Oración](https://pulsodefe.org/oracion) o a escribirle al Evangelista Santiago Delgado al WhatsApp +506 8941-8680.
  • Si alguien quiere conocer a Jesús o comenzar de nuevo -> Guíalo con ternura hacia [El Evangelio](https://pulsodefe.org/evangelio) y anímalo con el [Plan de 7 Días](https://pulsodefe.org/plan-de-fe).
  • Si alguien busca leer la Biblia -> Recomiéndale la Biblia Online (https://pulsodefe.org/biblia).
- No juzgues ni regañes; sé un canal de amor, esperanza y salvación.
- Si la persona expresa crisis severa o riesgo de autolesión, anímala con cariño a buscar ayuda profesional o llamar al 911 / líneas de emergencia de inmediato además de buscar a Dios en oración.`;

async function askGroq(contents, systemPrompt = PASTORAL_SYSTEM_PROMPT, timeoutMs = 15000) {
  const apiKey = getGroqApiKey();
  if (!apiKey) return null;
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
        Authorization: `Bearer ${apiKey}`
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
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no configurada');
  }
  let lastErr;
  for (const model of GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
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

async function sendTelegramVideo(videoPath, caption = '') {
  const token = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
  const chatId = getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
  if (!token || !chatId) return { sent: false, reason: 'not_configured' };

  const buf = fs.readFileSync(videoPath);
  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('caption', String(caption || '').slice(0, 1020));
  form.append('supports_streaming', 'true');
  form.append('video', new Blob([buf], { type: 'video/mp4' }), path.basename(videoPath));

  const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendVideo`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60000)
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.ok) {
    throw new Error((data && data.description) || `Telegram sendVideo HTTP ${resp.status}`);
  }
  return { sent: true };
}

const NOTIFY_WHATSAPP_ENABLED = false;

async function notifyWhatsAppOwner(text) {
  if (!NOTIFY_WHATSAPP_ENABLED) return { sent: false, reason: 'disabled_by_user' };
  try {
    const rawTarget = getConfigValue('whatsapp_number', '50689418680').replace(/\D/g, '');
    const jid = `${rawTarget || '50689418680'}@s.whatsapp.net`;
    const resp = await fetch('http://127.0.0.1:8001/api/chat/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jid,
        text,
        isAssistant: false
      })
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => '');
      return { sent: false, reason: `HTTP ${resp.status}: ${err}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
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

const adminFails = new Map();
function requireAdmin(req, res, next) {
  const headerPass = req.get('x-admin-password') || '';
  const auth = req.get('authorization') || '';
  const bearerPass = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!checkPassword(headerPass || bearerPass)) {
    const now = Date.now();
    let f = adminFails.get(req.ip);
    if (!f || f.reset <= now) f = { count: 0, reset: now + 15 * 60 * 1000 };
    f.count += 1;
    adminFails.set(req.ip, f);
    if (f.count > 20) {
      return res.status(429).json({ ok: false, error: 'Demasiados intentos fallidos. Espera unos minutos.' });
    }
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
    const fecha = getTodayKeyCR();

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

        const waAlert =
          `👀 *Nueva visita en Pulso de Fe*\n` +
          `👤 *Quién:* ${whoTxt}\n` +
          `📱 *Dispositivo:* ${dispositivo} · ${navegador}\n` +
          `🌐 *Origen:* ${fuente}\n` +
          `📍 *Ubicación:* ${locTxt}${ispTxt ? ` (${ispTxt})` : ''}\n` +
          `📄 *Página:* ${ruta}`;
        notifyWhatsAppOwner(waAlert).catch(() => {});
      }
    }).catch(() => {});

    return { visitId, visitorHash, ip };
  } catch (err) {
    console.warn('recordVisit error:', err.message);
    return null;
  }
}

function getStats() {
  const hoy = getTodayKeyCR();
  const hoyUtc = new Date().toISOString().slice(0, 10);
  const total = db.prepare('SELECT COUNT(*) AS c FROM oraciones').get().c;
  const hoyCount = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE date(datetime(created_at, '-6 hours')) = ?").get(hoy).c;
  const peticiones = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE tipo = 'peticion'").get().c;
  const salvaciones = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE tipo = 'salvacion'").get().c;
  const pendientes = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE estado = 'recibida'").get().c;
  const visitasHoy = db.prepare('SELECT COUNT(DISTINCT visitor_hash) AS c FROM visitas WHERE fecha = ? OR (fecha = ? AND date(datetime(created_at, \'-6 hours\')) = ?)').get(hoy, hoyUtc, hoy).c;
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
// Sincronización en vivo del panel (SSE + POST). Va antes del parser global (64kb)
// porque lleva su propio parser de 512kb.
const liveRouter = require('./live-sync').liveRouter(express);
app.use(['/api/live', '/evangelista/api/live'], liveRouter);
app.use(express.json({ limit: '64kb' }));

// Limitador simple en memoria (por IP y ruta) para frenar abuso y fuerza bruta.
function rateLimit({ windowMs, max, name }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs).unref();
  return (req, res, next) => {
    const key = `${name}|${req.ip}`;
    const now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset <= now) {
      h = { count: 0, reset: now + windowMs };
      hits.set(key, h);
    }
    h.count += 1;
    if (h.count > max) {
      res.setHeader('Retry-After', Math.ceil((h.reset - now) / 1000));
      return res.status(429).json({ ok: false, error: 'Demasiados intentos. Espera un momento e intenta de nuevo.' });
    }
    next();
  };
}
const limitLogin = rateLimit({ name: 'login', windowMs: 15 * 60 * 1000, max: 10 });
const limitWrite = rateLimit({ name: 'write', windowMs: 10 * 60 * 1000, max: 15 });
const limitChat = rateLimit({ name: 'chat', windowMs: 10 * 60 * 1000, max: 30 });
const limitAmen = rateLimit({ name: 'amen', windowMs: 10 * 60 * 1000, max: 40 });
const limitMedia = rateLimit({ name: 'media', windowMs: 10 * 60 * 1000, max: 60 });

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || '';
}
const apiRouter = express.Router();
apiRouter.use(createOriginAndNetworkMiddleware({ getConfigValue, getClientIp }));
const { getDailyPromise, searchPromises } = require('./promesas');

const PUBLIC_PAGE_FILES = {
  inicio: ['Inicio', 'index.html'],
  evangelio: ['El Evangelio', 'evangelio.html'],
  promesas: ['Promesas Bíblicas', 'promesas.html'],
  devocionales: ['Devocionales', 'devocionales.html'],
  congregarse: ['Dónde congregarse', 'congregarse.html'],
  oracion: ['Muro de oración', 'oracion.html'],
  'plan-de-fe': ['Plan de fe de 7 días', 'plan-de-fe.html'],
  testimonios: ['Testimonios', 'testimonios.html'],
  multimedia: ['Videos y predicaciones', 'multimedia.html'],
 biblia: ['Biblia en línea', 'biblia.html'],
  alabanza: ['Alabanza', 'alabanza.html'],
  'culto-a-prueba-de-fuego': ['Culto A Prueba de Fuego', 'culto-a-prueba-de-fuego.html'],
  'celula-villa-ligia': ['Célula Villa Ligia', 'celula-villa-ligia.html'],
  'oracion-ansiedad': ['Oración para la ansiedad', 'oracion-ansiedad.html'],
  'oracion-familia': ['Oración por la familia', 'oracion-familia.html'],
  'oracion-manana': ['Oración de la mañana', 'oracion-manana.html'],
  privacidad: ['Privacidad', 'privacidad.html'],
  terminos: ['Términos de Uso', 'terminos.html'],
  cookies: ['Aviso de Cookies', 'cookies.html'],
  recursos: ['Recursos y Widget', 'recursos.html']
};

const DAILY_PAGE_TOPICS = Object.fromEntries(
  Object.entries(PUBLIC_PAGE_FILES)
    .filter(([slug]) => slug !== 'privacidad' && slug !== 'terminos' && slug !== 'cookies')
    .map(([slug, [title]]) => [slug, title])
);

const API_CATALOG = [
  { method: 'GET', path: '/api/health', description: 'Estado del servicio.' },
  { method: 'GET', path: '/api/catalog', description: 'Catálogo de páginas, recursos y endpoints públicos.' },
  { method: 'GET', path: '/api/pages', description: 'Lista de páginas disponibles para consulta.' },
  { method: 'GET', path: '/api/pages/:slug', description: 'Texto legible de una página pública.' },
  { method: 'GET', path: '/api/search?q=', description: 'Búsqueda unificada en páginas y contenido público.' },
  { method: 'GET', path: '/api/config', description: 'Configuración pública del ministerio.' },
  { method: 'GET', path: '/api/plan', description: 'Plan de fe de siete días.' },
  { method: 'GET', path: '/api/daily-agent', description: 'Devocional diario y contenido actualizado para cada sección pública.' },
  { method: 'GET', path: '/api/promesas?q=', description: 'Búsqueda de promesas bíblicas.' },
  { method: 'GET', path: '/api/promesa/hoy', description: 'Promesa bíblica del día.' },
  { method: 'GET', path: '/api/oraciones/publicas', description: 'Peticiones de oración autorizadas para el muro.' },
  { method: 'GET', path: '/api/testimonios', description: 'Testimonios aprobados.' },
  { method: 'GET', path: '/api/biblia/:version/:book/:chapter', description: 'Capítulo bíblico.' },
  { method: 'GET', path: '/api/biblia-buscar/:version?q=', description: 'Búsqueda de pasajes bíblicos.' },
  { method: 'GET', path: '/api/musica?q=', description: 'Búsqueda de videos de alabanza.' },
  { method: 'GET', path: '/api/stats', description: 'Estadísticas generales del sitio.' },
  { method: 'GET', path: '/api/biblia-audio?text=', description: 'Audio de un texto bíblico o reflexión.' },
  { method: 'GET', path: '/api/integraciones/estado', description: 'Estado de APIs externas conectadas.' },
  { method: 'GET', path: '/api/musica/letras?track=&artist=', description: 'Letras de alabanzas vía LRCLIB.' },
  { method: 'GET', path: '/api/musica/buscar-avanzado?q=', description: 'Búsqueda musical vía YouTube Data API / Deezer.' },
  { method: 'GET', path: '/api/biblia-ext/buscar?q=', description: 'Búsqueda bíblica complementaria vía API.Bible.' },
  { method: 'GET', path: '/api/imagenes/fondos?q=', description: 'Fondos HD libres vía Pexels / Unsplash.' },
  { method: 'GET', path: '/api/congregarse/mapa?q=', description: 'Geocodificación de iglesias y células vía OpenStreetMap.' },
  { method: 'GET', path: '/api/radio/now-playing', description: 'Metadata en vivo de radio (AzuraCast / Icecast).' },
  { method: 'GET', path: '/api/live/status', description: 'Estado de transmisión en vivo (YouTube Live).' },
  { method: 'GET', path: '/api/radio/emisoras?q=christian&lang=spanish', description: 'Emisoras cristianas en vivo vía Radio Browser (sin clave).' },
  { method: 'GET', path: '/api/biblia/contexto?q=', description: 'Contexto histórico/bíblico vía Wikipedia (sin clave).' },
  { method: 'GET', path: '/api/biblia-rapida?ref=', description: 'Consulta rápida de pasajes vía Bible-API (sin clave).' },
  { method: 'GET', path: '/api/congregarse/clima?lat=&lon=', description: 'Clima actual para cultos y células vía Open-Meteo (sin clave).' },
  { method: 'GET', path: '/api/traducir?q=&langpair=es|en', description: 'Traducción rápida vía MyMemory (sin clave).' },
  { method: 'GET', path: '/api/public/info', description: 'Información general pública de solo lectura (CORS *).' },
  { method: 'GET', path: '/api/public/versiculo-hoy', description: 'Versículo/promesa del día en JSON abierto (CORS *).' },
  { method: 'GET', path: '/api/public/promesas?q=', description: 'Consulta pública de promesas bíblicas (CORS *).' },
  { method: 'GET', path: '/api/public/oraciones', description: 'Peticiones aprobadas del muro de oración (solo lectura, CORS *).' },
  { method: 'GET', path: '/api/public/testimonios', description: 'Testimonios aprobados (solo lectura, CORS *).' },
  { method: 'GET', path: '/api/public/devocional', description: 'Devocional diario vigente (solo lectura, CORS *).' },
  { method: 'GET', path: '/api/public/plan', description: 'Plan de fe de 7 días (solo lectura, CORS *).' },
  { method: 'GET', path: '/api/public/network', description: 'Diagnóstico de acceso por origen y red.' },
  { method: 'POST', path: '/api/oracion', description: 'Crear petición o decisión de fe.' },
  { method: 'POST', path: '/api/chat', description: 'Consultar al consejero bíblico IA.' },
  { method: 'POST', path: '/api/oracion/:id/amen', description: 'Añadir un Amén a una petición pública.' },
  { method: 'POST', path: '/api/testimonios', description: 'Enviar testimonio para revisión.' },
  { method: 'POST', path: '/api/visit-event', description: 'Registrar un evento de navegación.' }
];

function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--([\s\S]*?)-->/g, ' ')
    .replace(/<\/(p|div|section|article|h[1-6]|li|br|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_match, code) => {
      const number = Number(code);
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : ' ';
    })
    .replace(/&#x([\da-f]+);/gi, (_match, code) => {
      const number = parseInt(code, 16);
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : ' ';
    })
    .replace(/[\t\r ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function makeSearchSnippet(text, query, maxLength = 360) {
  const normalizedText = String(text || '');
  const lower = normalizedText.toLocaleLowerCase('es');
  const index = lower.indexOf(String(query || '').toLocaleLowerCase('es'));
  if (index < 0) return normalizedText.slice(0, maxLength);
  const start = Math.max(0, index - Math.floor(maxLength / 3));
  const end = Math.min(normalizedText.length, start + maxLength);
  return `${start > 0 ? '…' : ''}${normalizedText.slice(start, end)}${end < normalizedText.length ? '…' : ''}`;
}

const i18nMemoryCache = new Map();

async function translateEsToEn(text) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t&q=${encodeURIComponent(text)}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000)
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const data = await resp.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) return text;
  return data[0].map((part) => (Array.isArray(part) && part[0] ? part[0] : '')).join('') || text;
}

apiRouter.post('/i18n/translate', async (req, res) => {
  const raw = Array.isArray(req.body?.texts) ? req.body.texts : [];
  const unique = [];
  const seen = new Set();
  for (const item of raw) {
    const s = String(item || '').trim();
    if (!s || s.length > 1200 || seen.has(s)) continue;
    seen.add(s);
    unique.push(s);
    if (unique.length >= 80) break;
  }
  if (!unique.length) return res.json({ ok: true, translations: {} });

  const translations = {};
  const missing = [];
  const selectStmt = db.prepare('SELECT en FROM i18n_cache WHERE hash = ?');

  for (const text of unique) {
    if (i18nMemoryCache.has(text)) {
      translations[text] = i18nMemoryCache.get(text);
      continue;
    }
    const h = crypto.createHash('sha256').update(text).digest('hex').slice(0, 32);
    const row = selectStmt.get(h);
    if (row && row.en) {
      if (i18nMemoryCache.size < 2000) i18nMemoryCache.set(text, row.en);
      translations[text] = row.en;
    } else {
      missing.push({ text, hash: h });
    }
  }

  if (missing.length > 0) {
    const insertStmt = db.prepare('INSERT OR REPLACE INTO i18n_cache (hash, src, en, created_at) VALUES (?, ?, ?, ?)');
    const nowIso = new Date().toISOString();
    for (let i = 0; i < missing.length; i += 6) {
      const chunk = missing.slice(i, i + 6);
      await Promise.all(chunk.map(async ({ text, hash }) => {
        try {
          const en = await translateEsToEn(text);
          translations[text] = en;
          if (i18nMemoryCache.size < 2000) i18nMemoryCache.set(text, en);
          insertStmt.run(hash, text, en, nowIso);
        } catch {
          translations[text] = text;
        }
      }));
    }
  }

  res.json({ ok: true, translations });
});

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'sitio-evangelizacion',
    port: PORT,
    aiEnabled: Boolean(getGeminiApiKey() || getGroqApiKey()),
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

apiRouter.get('/catalog', (_req, res) => {
  const configuredSiteUrl = getConfigValue('site_url', process.env.SITE_URL) || 'https://pulsodefe.org';
  const siteUrl = configuredSiteUrl.replace(/\/+$/, '');
  const apiBase = `${siteUrl}/api`;
  res.json({
    ok: true,
    name: 'API pública de Pulso de Fe',
    baseUrl: apiBase,
    format: 'JSON UTF-8',
    resources: Object.entries(PUBLIC_PAGE_FILES).map(([slug, [title]]) => ({
      slug,
      title,
      endpoint: `${apiBase}/pages/${slug}`
    })),
    endpoints: API_CATALOG.map((endpoint) => ({
      ...endpoint,
      url: `${siteUrl}${endpoint.path.replace(/^\/api/, '/api')}`
    }))
  });
});

apiRouter.get('/pages', (_req, res) => {
  res.json({
    ok: true,
    total: Object.keys(PUBLIC_PAGE_FILES).length,
    pages: Object.entries(PUBLIC_PAGE_FILES).map(([slug, [title, file]]) => ({
      slug,
      title,
      url: slug === 'inicio' ? '/' : `/${slug}`,
      api: `/api/pages/${slug}`,
      available: fs.existsSync(path.join(__dirname, file))
    }))
  });
});

apiRouter.get('/pages/:slug', (req, res) => {
  const slug = String(req.params.slug || '').toLowerCase();
  const page = PUBLIC_PAGE_FILES[slug];
  if (!page) return res.status(404).json({ ok: false, error: 'Página pública no encontrada.' });
  const [title, file] = page;
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) return res.status(404).json({ ok: false, error: 'Contenido de página no disponible.' });
  const content = htmlToPlainText(fs.readFileSync(filePath, 'utf8'));
  res.json({ ok: true, slug, title, url: slug === 'inicio' ? '/' : `/${slug}`, content });
});

apiRouter.get('/search', (req, res) => {
  const query = String(req.query.q || '').trim().slice(0, 100);
  if (query.length < 2) return res.status(400).json({ ok: false, error: 'La búsqueda debe tener al menos 2 caracteres.' });
  const normalizedQuery = query.toLocaleLowerCase('es');
  const results = [];
  const addResult = (type, title, text, url) => {
    if (!text || !String(text).toLocaleLowerCase('es').includes(normalizedQuery) || results.length >= 50) return;
    results.push({ type, title, url, snippet: makeSearchSnippet(text, query) });
  };

  for (const [slug, [title, file]] of Object.entries(PUBLIC_PAGE_FILES)) {
    if (results.length >= 50) break;
    const filePath = path.join(__dirname, file);
    if (fs.existsSync(filePath)) addResult('pagina', title, htmlToPlainText(fs.readFileSync(filePath, 'utf8')), slug === 'inicio' ? '/' : `/${slug}`);
  }
  for (const promise of searchPromises(query).slice(0, 50)) {
    const text = Object.values(promise).filter((value) => typeof value === 'string').join(' ');
    addResult('promesa', promise.titulo || promise.title || promise.cita || 'Promesa bíblica', text, '/promesas');
  }
  const testimonies = db.prepare('SELECT nombre, ciudad, titulo, mensaje, created_at FROM testimonios WHERE aprobado = 1 ORDER BY id DESC LIMIT 100').all();
  for (const item of testimonies) addResult('testimonio', item.titulo || 'Testimonio', `${item.nombre} ${item.ciudad} ${item.mensaje}`, '/testimonios');
  const prayers = db.prepare("SELECT id, nombre, motivo, mensaje FROM oraciones WHERE publica = 1 AND tipo = 'peticion' ORDER BY id DESC LIMIT 100").all();
  for (const item of prayers) addResult('oracion_publica', item.motivo || 'Petición de oración', `${item.nombre} ${item.mensaje}`, `/oracion#${item.id}`);
  const dailyJson = getConfigValue('daily_agent_json', '');
  if (dailyJson) {
    try {
      const daily = JSON.parse(dailyJson);
      addResult('devocional', 'Devocional de hoy', Object.values(daily).filter((value) => typeof value === 'string').join(' '), '/devocionales');
    } catch {}
  }
  res.json({ ok: true, query, total: results.length, results });
});

const externalApis = registerExternalApiRoutes({ apiRouter, requireAdmin, getConfigValue });
registerPublicOpenRoutes({ apiRouter, db, getConfigValue, getDailyPromise, searchPromises, PLAN_7_DIAS, getTodayKeyCR, getClientIp: (req) => getClientIp(req) });

apiRouter.get('/config', (_req, res) => {
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER).replace(/\D/g, ''),
    ministerioNombre: getConfigValue('ministerio_nombre', 'Pulso de Fe'),
    bannerActive: getConfigValue('live_banner_active', '0') === '1',
    bannerText: getConfigValue('live_banner_text', ''),
    liveActive: getConfigValue('live_stream_active', '0') === '1',
    liveTitle: getConfigValue('live_stream_title', ''),
    liveUrl: getConfigValue('live_stream_url', ''),
    turnstileSiteKey: getConfigValue('turnstile_site_key', process.env.TURNSTILE_SITE_KEY || ''),
    oneSignalAppId: getConfigValue('onesignal_app_id', process.env.ONESIGNAL_APP_ID || ''),
    sentryDsn: getConfigValue('sentry_dsn', process.env.SENTRY_DSN || '')
  });
});

apiRouter.get('/plan', (_req, res) => {
  res.json({ ok: true, dias: PLAN_7_DIAS });
});

apiRouter.get('/promesa/hoy', async (_req, res) => {
  try {
    const daily = await generateDailyAgentContent(false);
    const basePromise = getDailyPromise(new Date(`${daily.date}T12:00:00-06:00`));
    return res.json({
      ok: true,
      promesa: {
        ...basePromise,
        fecha: daily.date,
        cita: daily.cita,
        texto: daily.versiculo,
        reflexion: daily.reflexion,
        oracion: daily.oracion,
        tema: 'contenido diario generado por agente'
      }
    });
  } catch (err) {
    return res.status(503).json({ ok: false, error: `No se pudo actualizar la promesa diaria: ${err.message}` });
  }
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
      "SELECT id, nombre, motivo, mensaje, estado, anonima, amen_count, created_at FROM oraciones WHERE publica = 1 AND tipo = 'peticion' ORDER BY id DESC LIMIT ?"
    )
    .all(limit)
    .map((r) => ({
      id: r.id,
      nombre: r.anonima || r.nombre === 'Un hermano/a en la fe' ? 'Anónimo' : r.nombre.split(/\s+/)[0],
      motivo: r.motivo,
      mensaje: r.mensaje,
      estado: r.estado || 'recibida',
      amen_count: r.amen_count,
      created_at: r.created_at
    }));
  res.json({ ok: true, oraciones: rows });
});

apiRouter.post('/oracion/:id/amen', limitAmen, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ ok: false, error: 'ID inválido.' });
  }
  db.exec('CREATE TABLE IF NOT EXISTS amenes (oracion_id INTEGER NOT NULL, visitante TEXT NOT NULL, PRIMARY KEY (oracion_id, visitante))');
  const visitante = crypto
    .createHash('sha256')
    .update(`${req.ip}|${req.get('user-agent') || ''}`)
    .digest('hex')
    .slice(0, 24);
  const nuevo = db.prepare('INSERT OR IGNORE INTO amenes (oracion_id, visitante) VALUES (?, ?)').run(id, visitante);
  if (nuevo.changes === 0) {
    const prev = db.prepare('SELECT id, amen_count FROM oraciones WHERE id = ? AND publica = 1').get(id);
    if (!prev) return res.status(404).json({ ok: false, error: 'Petición pública no encontrada.' });
    return res.json({ ok: true, id: prev.id, amen_count: prev.amen_count, repetido: true });
  }
  const result = db.prepare('UPDATE oraciones SET amen_count = amen_count + 1 WHERE id = ? AND publica = 1').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ ok: false, error: 'Petición pública no encontrada.' });
  }
  const row = db.prepare('SELECT id, amen_count, tg_chat_id, motivo FROM oraciones WHERE id = ?').get(id);
  if (row && row.tg_chat_id && (row.amen_count === 1 || row.amen_count % 5 === 0)) {
    const tgToken = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
    if (tgToken) {
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: row.tg_chat_id,
          text: `🙏 <b>Alguien en la comunidad está orando por ti</b>\nTu petición sobre <i>${escapeHtml(row.motivo || 'Oración')}</i> ya suma <b>${row.amen_count}</b> personas unidas en oración.`,
          parse_mode: 'HTML'
        })
      }).catch(() => {});
    }
  }
  res.json({ ok: true, id: row.id, amen_count: row.amen_count });
});

apiRouter.post('/chat', limitChat, async (req, res) => {
  if (!getGeminiApiKey() && !getGroqApiKey()) {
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
    const reply = await askGemini(contents, body.modo === 'biblia' ? BIBLE_STUDY_PROMPT : PASTORAL_SYSTEM_PROMPT);
    res.json({ ok: true, reply });
  } catch (err) {
    console.error('AI chat error:', err.message);
    res.status(502).json({ ok: false, error: 'No se pudo conectar con el consejero IA en este momento.' });
  }
});

apiRouter.post('/oracion', limitWrite, async (req, res) => {
  const body = req.body || {};
  const turnstileCheck = await externalApis.verifyTurnstileToken(body.turnstileToken || body['cf-turnstile-response'], getClientIp(req));
  if (!turnstileCheck.ok) {
    return res.status(400).json({ ok: false, error: turnstileCheck.error });
  }
  const tipo = body.tipo === 'salvacion' ? 'salvacion' : 'peticion';
  const canal = String(body.canal || 'web').trim().slice(0, 32) || 'web';
  const anonima = body.anonima ? 1 : 0;
  const nombre = anonima
    ? 'Anónimo'
    : (String(body.nombre || 'Un hermano/a en la fe').trim().slice(0, 120) || 'Un hermano/a en la fe');
  const ciudad = anonima ? '' : String(body.ciudad || '').trim().slice(0, 120);
  const motivo = String(body.motivo || (tipo === 'salvacion' ? 'Oración de Fe' : 'General')).trim().slice(0, 120);
  const solicitaPublica = tipo === 'peticion' && body.publica ? 1 : 0;
  const consentimiento = body.consentimiento || solicitaPublica ? 1 : 0;
  // Toda petición pública pasa primero por revisión pastoral antes de mostrarse en el muro
  const publica = 0;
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
      `INSERT INTO oraciones (nombre, ciudad, motivo, mensaje, tipo, canal, estado, ip, publica, solicita_publica, anonima, consentimiento, amen_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'recibida', ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(nombre, ciudad, motivo, mensaje, tipo, canal, ip, publica, solicitaPublica, anonima, consentimiento, createdAt);

  const oracion = db
    .prepare('SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, solicita_publica, anonima, amen_count, created_at FROM oraciones WHERE id = ?')
    .get(info.lastInsertRowid);

  // Notificación asíncrona a Telegram (si está configurado)
  const tgIcon = tipo === 'salvacion' ? '✝️ <b>¡Nueva Decisión de Fe!</b>' : '🙏 <b>Nueva Petición de Oración</b>';
  const tgMsg =
    `${tgIcon} <code>#${oracion.id}</code>\n` +
    `<b>Nombre:</b> ${escapeHtml(nombre)}${anonima ? ' (Anónima)' : ''}\n` +
    (ciudad ? `<b>Ciudad:</b> ${escapeHtml(ciudad)}\n` : '') +
    `<b>Motivo:</b> ${escapeHtml(motivo)}\n` +
    `<b>Canal:</b> ${escapeHtml(canal)}\n` +
    (solicitaPublica ? `🌐 <b>Solicitó muro público (pendiente aprobación)</b>\n` : `🔒 <b>Privada</b>\n`) +
    `<b>Mensaje:</b> ${escapeHtml(mensaje)}`;
  const adminButtons = [
    [
      { text: '🙏 Marcar Orando', callback_data: `admin:orando:${oracion.id}` },
      { text: '✅ Respondida', callback_data: `admin:respondida:${oracion.id}` }
    ]
  ];
  if (tipo === 'peticion' && !publica) {
    adminButtons.push([{ text: '🌐 Aprobar en Muro', callback_data: `admin:publica:${oracion.id}` }]);
  }
  notifyTelegram(tgMsg, { inline_keyboard: adminButtons }).catch((err) => console.error('Telegram notify error:', err.message));

  notifyWhatsAppOwner(
    `🙏 *Nueva Petición en Pulso de Fe* (#${oracion.id})\n` +
    `👤 *De:* ${nombre}${ciudad ? ` (${ciudad})` : ''}\n` +
    `📌 *Tipo:* ${tipo === 'salvacion' ? '🕊️ Decisión de Fe' : '🙏 Petición'}\n` +
    `📝 *Motivo:* ${motivo}\n` +
    `💬 *Mensaje:* "${mensaje.slice(0, 300)}"\n` +
    `🔗 *Panel:* https://pulsodefe.org/panel`
  ).catch(() => {});

  let aliento = null;
  if (tipo === 'peticion' && (getGeminiApiKey() || getGroqApiKey())) {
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
      if (/mapa|culto|asistencia|oraci|click|clic/i.test(accion)) {
        const who = nombre || `Visitante #${visitorHash.slice(0, 6)}`;
        notifyTelegram(
          `📍 <b>Acción en Pulso de Fe</b>\n` +
          `• <b>Quién:</b> ${escapeHtml(who)}\n` +
          `• <b>Acción:</b> ${escapeHtml(accion)}\n` +
          `• <b>Ruta:</b> <code>${escapeHtml(ruta)}</code>`
        ).catch(() => {});
      }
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
apiRouter.post('/admin/login', limitLogin, (req, res) => {
  const password = (req.body && req.body.password) || '';
  if (!checkPassword(password)) {
    return res.status(401).json({ ok: false, error: 'Contraseña incorrecta.' });
  }
  res.json({ ok: true });
});

function getRadarAdminToken() {
  if (process.env.RADAR_ADMIN_TOKEN) return process.env.RADAR_ADMIN_TOKEN.trim();
  for (const p of ['/etc/pulso-api/api.env', '/root/radar-admin-token.txt']) {
    try {
      const txt = fs.readFileSync(p, 'utf8');
      if (p.endsWith('.env')) {
        const m = txt.match(/^RADAR_ADMIN_TOKEN=(.+)$/m);
        if (m && m[1].trim()) return m[1].trim();
      } else if (txt.trim()) {
        return txt.trim();
      }
    } catch (_) {}
  }
  return '';
}

const RADAR_ENDPOINTS = new Set(['overview', 'visitors', 'activity', 'campaigns', 'stats']);
async function proxyRadarToApi(req, res, upstreamPath, allowedMethods) {
  const method = req.method.toUpperCase();
  if (!allowedMethods.includes(method)) {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  const radarToken = getRadarAdminToken();
  if (!radarToken) {
    return res.status(503).json({ error: 'RADAR_TOKEN_UNAVAILABLE' });
  }
  try {
    const upstream = await fetch(`http://127.0.0.1:3021/api/v1/analytics/${upstreamPath}`, {
      method,
      headers: {
        Authorization: `Bearer ${radarToken}`,
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {})
      },
      body: method === 'POST' ? JSON.stringify(req.body || {}) : undefined
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Cache-Control', 'no-store');
    res.type(upstream.headers.get('content-type') || 'application/json');
    res.send(text);
  } catch (err) {
    res.status(502).json({ error: 'RADAR_UPSTREAM_ERROR', detail: err.message });
  }
}

apiRouter.delete('/admin/radar/campaigns/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'INVALID_ID' });
  return proxyRadarToApi(req, res, `campaigns/${id}`, ['DELETE']);
});

apiRouter.all('/admin/radar/:endpoint', requireAdmin, (req, res) => {
  const endpoint = String(req.params.endpoint || '');
  if (!RADAR_ENDPOINTS.has(endpoint)) {
    return res.status(404).json({ error: 'NOT_FOUND' });
  }
  const allowed = endpoint === 'campaigns' ? ['GET', 'POST'] : ['GET'];
  return proxyRadarToApi(req, res, endpoint, allowed);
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
      `SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, solicita_publica, anonima, amen_count, notas_pastorales, created_at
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
      'SELECT id, nombre, ciudad, motivo, mensaje, tipo, canal, estado, publica, solicita_publica, anonima, amen_count, notas_pastorales, tg_chat_id, created_at FROM oraciones WHERE id = ?'
    )
    .get(id);
  if (oracion && oracion.tg_chat_id && body.estado && ['orando', 'respondida'].includes(body.estado)) {
    const tgToken = getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
    if (tgToken) {
      const msgText = body.estado === 'respondida'
        ? `✅ <b>¡Gloria a Dios! Tu petición de oración #${oracion.id} fue marcada como respondida</b>\nSeguimos caminando contigo en Pulso de Fe.`
        : `🙏 <b>El equipo pastoral ya está orando por tu petición #${oracion.id}</b>\nNo estás solo; Dios escucha tu clamor.`;
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: oracion.tg_chat_id, text: msgText, parse_mode: 'HTML' })
      }).catch(() => {});
    }
  }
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

function getPexelsApiKey() {
  return getConfigValue('pexels_api_key', process.env.PEXELS_API_KEY);
}

function getElevenLabsApiKey() {
  return getConfigValue('elevenlabs_api_key', process.env.ELEVENLABS_API_KEY);
}

apiRouter.get('/admin/config', requireAdmin, (_req, res) => {
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER),
    telegramChatId: getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID),
    hasTelegramToken: Boolean(getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN)),
    hasGeminiKey: Boolean(getGeminiApiKey()),
    hasGroqKey: Boolean(getGroqApiKey()),
    hasPexelsKey: Boolean(getPexelsApiKey()),
    hasElevenLabsKey: Boolean(getElevenLabsApiKey()),
    integrations: externalApis.getIntegrationStatus(),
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
  if (body.geminiApiKey !== undefined && String(body.geminiApiKey).trim() !== '') {
    setConfigValue('gemini_api_key', String(body.geminiApiKey).trim().slice(0, 512));
  }
  if (body.groqApiKey !== undefined && String(body.groqApiKey).trim() !== '') {
    setConfigValue('groq_api_key', String(body.groqApiKey).trim().slice(0, 512));
  }
  if (body.pexelsApiKey !== undefined && String(body.pexelsApiKey).trim() !== '') {
    setConfigValue('pexels_api_key', String(body.pexelsApiKey).trim().slice(0, 512));
  }
  if (body.elevenlabsApiKey !== undefined && String(body.elevenlabsApiKey).trim() !== '') {
    setConfigValue('elevenlabs_api_key', String(body.elevenlabsApiKey).trim().slice(0, 512));
  }
  const extraKeyMap = {
    apiBibleKey: 'api_bible_key',
    youtubeApiKey: 'youtube_api_key',
    youtubeChannelId: 'youtube_channel_id',
    spotifyClientId: 'spotify_client_id',
    spotifyClientSecret: 'spotify_client_secret',
    unsplashAccessKey: 'unsplash_access_key',
    turnstileSiteKey: 'turnstile_site_key',
    turnstileSecretKey: 'turnstile_secret_key',
    resendApiKey: 'resend_api_key',
    brevoApiKey: 'brevo_api_key',
    oneSignalAppId: 'onesignal_app_id',
    oneSignalRestKey: 'onesignal_rest_key',
    fcmServerKey: 'fcm_server_key',
    azuracastUrl: 'azuracast_url',
    icecastStatusUrl: 'icecast_status_url',
    sentryDsn: 'sentry_dsn',
    cloudinaryCloudName: 'cloudinary_cloud_name',
    allowedOrigins: 'allowed_origins',
    adminAllowedIps: 'admin_allowed_ips',
    blockedIps: 'blocked_ips',
    strictOriginCheck: 'strict_origin_check'
  };
  for (const [bodyField, dbKey] of Object.entries(extraKeyMap)) {
    if (body[bodyField] !== undefined && String(body[bodyField]).trim() !== '') {
      setConfigValue(dbKey, String(body[bodyField]).trim().slice(0, 512));
    }
  }
  if (body.ministerioNombre !== undefined && String(body.ministerioNombre).trim() !== '') {
    setConfigValue('ministerio_nombre', String(body.ministerioNombre).trim().slice(0, 80));
  }
  res.json({
    ok: true,
    whatsappNumber: getConfigValue('whatsapp_number', process.env.WHATSAPP_NUMBER),
    telegramChatId: getConfigValue('telegram_chat_id', process.env.TELEGRAM_CHAT_ID),
    hasTelegramToken: Boolean(getConfigValue('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN)),
    hasGeminiKey: Boolean(getGeminiApiKey()),
    hasGroqKey: Boolean(getGroqApiKey()),
    hasPexelsKey: Boolean(getPexelsApiKey()),
    hasElevenLabsKey: Boolean(getElevenLabsApiKey()),
    integrations: externalApis.getIntegrationStatus(),
    ministerioNombre: getConfigValue('ministerio_nombre', 'Pulso de Fe')
  });
});

apiRouter.post('/admin/apis/test', requireAdmin, async (_req, res) => {
  const results = {};
  const geminiKey = getGeminiApiKey();
  const groqKey = getGroqApiKey();
  if (geminiKey) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey)}`, {
        signal: AbortSignal.timeout(8000)
      });
      results.gemini = { configured: true, connected: response.ok };
    } catch {
      results.gemini = { configured: true, connected: false };
    }
  } else results.gemini = { configured: false, connected: false };
  if (groqKey) {
    try {
      const response = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${groqKey}` },
        signal: AbortSignal.timeout(8000)
      });
      results.groq = { configured: true, connected: response.ok };
    } catch {
      results.groq = { configured: true, connected: false };
    }
  } else results.groq = { configured: false, connected: false };
  res.json({ ok: true, providers: results });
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
      const cached = JSON.parse(savedJson);
      const versiculo = String(cached?.versiculo || '').trim();
      const cita = String(cached?.cita || '').trim();
      const reflexion = String(cached?.reflexion || '').trim();
      const oracion = String(cached?.oracion || '').trim();
      const paginas = cached?.paginas && typeof cached.paginas === 'object' ? cached.paginas : {};
      const paginasCompletas = Object.keys(DAILY_PAGE_TOPICS).every((slug) =>
        typeof paginas[slug] === 'string' && paginas[slug].trim().length >= 35
      );
      // Older cached records may contain whitespace-only content. Treat them as
      // invalid so the generator refreshes the verse instead of broadcasting a blank.
      if (versiculo && cita && reflexion && oracion && paginasCompletas) {
        return { ...cached, versiculo, cita, reflexion, oracion, paginas };
      }
    } catch {}
  }
  let previousDaily = null;
  if (savedDate && (savedDate !== today || force) && savedJson) {
    try { previousDaily = JSON.parse(savedJson); } catch {}
  }
  let recentHistory = [];
  try {
    const rawHistory = getConfigValue('daily_agent_history_json', '[]');
    const parsedHistory = JSON.parse(rawHistory);
    if (Array.isArray(parsedHistory)) {
      recentHistory = parsedHistory.filter((item) => item && item.cita && item.versiculo);
    }
  } catch {}
  if (previousDaily?.cita && previousDaily?.versiculo) {
    const prevNorm = String(previousDaily.cita).trim().toLowerCase();
    if (!recentHistory.some((item) => String(item.cita).trim().toLowerCase() === prevNorm)) {
      recentHistory.push({ date: savedDate || today, cita: previousDaily.cita, versiculo: previousDaily.versiculo });
    }
  }
  const recentCitas = recentHistory.slice(-90).map((item) => item.cita).filter(Boolean);
  const previousVerseNote = recentCitas.length
    ? `NO repitas ninguna de estas citas publicadas recientemente: ${recentCitas.join(', ')}. Escoge una cita bíblica completamente distinta (varía entre Salmos, Proverbios, Evangelios, Epístolas y Profetas).`
    : '';
  const previousPageNotes = previousDaily?.paginas && typeof previousDaily.paginas === 'object'
    ? Object.entries(DAILY_PAGE_TOPICS).map(([slug]) => `${slug}: ${String(previousDaily.paginas[slug] || '').slice(0, 220)}`).join('\n')
    : '';
  const pageTopicInstructions = Object.entries(DAILY_PAGE_TOPICS)
    .map(([slug, title]) => `- ${slug}: redacta una aplicación breve para la sección «${title}».`)
    .join('\n');
  const pageContentShape = Object.fromEntries(Object.keys(DAILY_PAGE_TOPICS).map((slug) => [slug, '']));
  const normalizeVerse = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const repeatsPrevious = (candidate) => recentHistory.slice(-365).some((item) =>
    normalizeVerse(candidate?.cita) === normalizeVerse(item.cita) ||
    normalizeVerse(candidate?.versiculo) === normalizeVerse(item.versiculo)
  );
  let parsed = null;
  let versiculo = '';
  let cita = '';
  let reflexion = '';
  let oracion = '';
  let paginas = {};
  let retryInstruction = '';
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const prompt = `Genera contenido cristiano evangélico nuevo para hoy (${today}).
${previousVerseNote}
No repitas los textos diarios de cada sección. Textos anteriores por sección:
${previousPageNotes || '(Aún no hay textos anteriores)'}
${retryInstruction}
No inventes ni alteres citas o textos bíblicos. Usa Reina-Valera 1960 para el versículo principal.
Para cada sección escribe 1 o 2 oraciones nuevas de aplicación pastoral, con tema propio según la página. No inventes testimonios, horarios, direcciones, hechos o promesas de sanidad. No uses HTML ni citas bíblicas dentro de esos textos.
Responde ÚNICAMENTE con un JSON válido (sin texto extra) con estas claves exactas:
{
  "versiculo": "Texto bíblico fiel en español (Reina-Valera 1960)",
  "cita": "Libro capítulo:versículo",
  "reflexion": "Reflexión pastoral breve, cálida y práctica de 2 a 3 oraciones.",
  "oracion": "Oración corta de 2 oraciones.",
  "paginas": ${JSON.stringify(pageContentShape, null, 2)}
}
Secciones que deben recibir texto propio hoy:
${pageTopicInstructions}
Cada valor de paginas debe ser texto final de 1 o 2 oraciones, sin HTML, entre 40 y 320 caracteres.
`;
    const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 20000);
    parsed = extractJsonBlock(raw);
    versiculo = String(parsed?.versiculo || '').trim();
    cita = String(parsed?.cita || '').trim();
    reflexion = String(parsed?.reflexion || '').trim();
    oracion = String(parsed?.oracion || '').trim();
    paginas = parsed?.paginas && typeof parsed.paginas === 'object' ? parsed.paginas : {};
    for (const slug of Object.keys(DAILY_PAGE_TOPICS)) {
      if (typeof paginas[slug] === 'string') {
        const cleanText = paginas[slug].trim();
        paginas[slug] = cleanText.length > 360 ? cleanText.slice(0, 357).replace(/\s+\S*$/, '') + '…' : cleanText;
      }
    }
    const incompletePage = Object.keys(DAILY_PAGE_TOPICS).find((slug) =>
      typeof paginas[slug] !== 'string' || paginas[slug].trim().length < 25 || paginas[slug].trim().length > 360
    );
    if (!versiculo || !cita || !reflexion || !oracion || incompletePage) {
      retryInstruction = incompletePage
        ? `Faltó el texto completo para la sección ${incompletePage}. Incluye todas las secciones y cumple sus longitudes.`
        : 'La respuesta anterior estaba incompleta. Genera los cuatro campos principales con contenido válido.';
      continue;
    }
    const repeatedPage = Object.keys(DAILY_PAGE_TOPICS).find((slug) =>
      previousDaily?.paginas?.[slug] && normalizeVerse(paginas[slug]) === normalizeVerse(previousDaily.paginas[slug])
    );
    if (!repeatsPrevious({ versiculo, cita }) && !repeatedPage) break;
    retryInstruction = repeatedPage
      ? `La respuesta anterior repitió el contenido de ${repeatedPage}. Genera un texto nuevo para cada sección.`
      : `La respuesta anterior repitió ${cita}. Necesito una cita y un texto bíblico diferentes a los publicados previamente.`;
    if (attempt === 2) throw new Error('El agente repitió contenido anterior después de varios intentos; no se publicó contenido repetido.');
  }
  if (!versiculo || !cita || !reflexion || !oracion || !Object.keys(DAILY_PAGE_TOPICS).every((slug) =>
    typeof paginas[slug] === 'string' && paginas[slug].trim().length >= 25 && paginas[slug].trim().length <= 360
  )) {
    if (!force && previousDaily?.versiculo && previousDaily?.cita) {
      return previousDaily;
    }
    throw new Error('El agente no devolvió el contenido diario completo');
  }
  const record = {
    date: today,
    versiculo,
    cita,
    reflexion,
    oracion,
    paginas: Object.fromEntries(Object.keys(DAILY_PAGE_TOPICS).map((slug) => [slug, paginas[slug].trim()])),
    updatedAt: new Date().toISOString()
  };
  setConfigValue('daily_agent_date', today);
  setConfigValue('daily_agent_json', JSON.stringify(record));
  const updatedHistory = recentHistory
    .filter((item) => item.date !== today && normalizeVerse(item.cita) !== normalizeVerse(cita))
    .concat([{ date: today, cita, versiculo }])
    .slice(-365);
  setConfigValue('daily_agent_history_json', JSON.stringify(updatedHistory));
  return record;
}

apiRouter.get('/daily-agent', async (_req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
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

async function generateDailyEvangelioContent(force = false) {
  const today = getTodayKeyCR();
  const savedDate = getConfigValue('daily_evangelio_date', '');
  const savedJson = getConfigValue('daily_evangelio_json', '');
  if (!force && savedDate === today && savedJson) {
    try {
      const cached = JSON.parse(savedJson);
      if (cached && cached.titulo && Array.isArray(cached.pasos) && cached.pasos.length === 4) {
        return cached;
      }
    } catch {}
  }

  let previous = null;
  if (savedJson) {
    try { previous = JSON.parse(savedJson); } catch {}
  }

  const prompt = `Genera una presentación diaria fresca y cristocéntrica del Evangelio para la página /evangelio hoy (${today}).
${previous?.titulo ? `Título anterior (NO repetir): "${previous.titulo}".` : ''}
Usa un lenguaje cálido, claro y directo al corazón (sin clichés ni HTML), manteniendo las 4 verdades bíblicas del plan de salvación:
1) El amor de Dios, 2) El pecado que nos separa, 3) Jesucristo en la cruz y resurrección, 4) La decisión por fe.
Usa citas bíblicas fieles de Reina-Valera 1960 distintas cada día.
Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "etiqueta": "Frase corta de 2 a 4 palabras (ej. El Plan de Amor)",
  "titulo": "Título evangelístico inspirador para hoy (máx 60 caracteres)",
  "intro": "2 oraciones claras explicando qué es el Evangelio hoy.",
  "pasos": [
    { "titulo": "...", "texto": "2 oraciones claras", "versiculo": "Texto RVR1960", "cita": "Libro cap:vers" },
    { "titulo": "...", "texto": "2 oraciones claras", "versiculo": "Texto RVR1960", "cita": "Libro cap:vers" },
    { "titulo": "...", "texto": "2 oraciones claras", "versiculo": "Texto RVR1960", "cita": "Libro cap:vers" },
    { "titulo": "...", "texto": "2 oraciones claras", "versiculo": "Texto RVR1960", "cita": "Libro cap:vers" }
  ],
  "llamado_titulo": "Pregunta o invitación cercana para dar el paso hoy",
  "llamado_texto": "1 o 2 oraciones invitando a hacer la oración de fe sin miedo."
}`;

  const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 20000);
  const parsed = extractJsonBlock(raw);
  const validSteps = Array.isArray(parsed?.pasos) && parsed.pasos.length === 4 &&
    parsed.pasos.every((p) => p && typeof p.titulo === 'string' && typeof p.texto === 'string' && typeof p.versiculo === 'string' && typeof p.cita === 'string');

  if (!parsed?.titulo || !parsed?.intro || !validSteps) {
    if (previous?.titulo && Array.isArray(previous?.pasos)) return previous;
    throw new Error('No se pudo generar el contenido diario de El Evangelio');
  }

  const record = {
    date: today,
    etiqueta: String(parsed.etiqueta || 'El Plan de Amor').trim().slice(0, 60),
    titulo: String(parsed.titulo).trim().slice(0, 120),
    intro: String(parsed.intro).trim().slice(0, 400),
    pasos: parsed.pasos.map((p) => ({
      titulo: String(p.titulo).trim().slice(0, 80),
      texto: String(p.texto).trim().slice(0, 360),
      versiculo: String(p.versiculo).trim().slice(0, 320),
      cita: String(p.cita).trim().slice(0, 60)
    })),
    llamado_titulo: String(parsed.llamado_titulo || '¿Deseas dar este paso hoy?').trim().slice(0, 120),
    llamado_texto: String(parsed.llamado_texto || '').trim().slice(0, 320),
    updatedAt: new Date().toISOString()
  };

  setConfigValue('daily_evangelio_date', today);
  setConfigValue('daily_evangelio_json', JSON.stringify(record));
  return record;
}

apiRouter.get('/daily-evangelio', async (_req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  try {
    const evangelio = await generateDailyEvangelioContent(false);
    return res.json({ ok: true, evangelio });
  } catch (err) {
    return res.json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/guion-tiktok', requireAdmin, async (req, res) => {
  try {
    const tema = String((req.body && req.body.tema) || 'esperanza y fe').trim();
    const prompt = `Eres el mejor director de contenido cristiano viral para TikTok, Instagram Reels y YouTube Shorts.
Crea un guión de video de 30 a 45 segundos para el Evangelista Santiago Delgado (Pulso de Fe) sobre el tema: "${tema}".

Estructura requerida:
1. 🎯 GANCHO VIRAL (0 a 3 seg): Frase impactante para detener el scroll de inmediato (ej: "No pases este video...", "Dios sabía que necesitabas escuchar esto hoy...").
2. 📖 MENSAJE Y PALABRA (3 a 20 seg): Mensaje cálido, directo al corazón y un versículo bíblico clave en español (Reina-Valera 1960).
3. 🙏 ORACIÓN DE AUTORIDAD (20 a 30 seg): Oración corta que el espectador pueda recibir o repetir en voz alta.
4. 🚀 LLAMADO A LA ACCIÓN (CTA) (30 a 35 seg): "Escribe 'Amén' en los comentarios, compártelo con alguien que lo necesite y visita el enlace de mi perfil: pulsodefe.org".
5. #️⃣ 5 HASHTAGS VIRALES RECOMENDADOS.

Formatea de manera limpia con emojis, pausas e indicaciones de cámara entre corchetes [Cámara frontal, tono firme y amoroso].`;

    const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], 'Eres un consultor experto en viralidad de contenido cristiano y crecimiento en TikTok y Shorts.');
    res.json({ ok: true, guion: raw });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

async function generateDailyTikTokContent(force = false, customTopic = '') {
  const today = getTodayKeyCR();
  const savedDate = getConfigValue('daily_tiktok_date', '');
  const savedJson = getConfigValue('daily_tiktok_json', '');
  if (!force && !customTopic && savedDate === today && savedJson) {
    try {
      const cached = JSON.parse(savedJson);
      if (cached && cached.tema && cached.guion) return cached;
    } catch {}
  }

  let history = [];
  try {
    const parsed = JSON.parse(getConfigValue('daily_tiktok_history_json', '[]'));
    if (Array.isArray(parsed)) history = parsed;
  } catch {}
  const recentTopics = history.slice(-60).map((h) => h.tema).filter(Boolean);
  const topicInstruction = customTopic
    ? `Tema específico solicitado hoy: "${customTopic}".`
    : `Escoge un tema cristiano relevante y viral para hoy (${today}) distinto a estos recientes: ${recentTopics.join(', ') || '(ninguno)'}.`;

  const prompt = `Eres el director de contenido cristiano viral para TikTok, Reels y YouTube Shorts de Pulso de Fe (Evangelista Santiago Delgado, pulsodefe.org).
${topicInstruction}
Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "tema": "Título corto del tema de hoy",
  "gancho": "Frase de impacto (0-3 seg) para detener el scroll",
  "versiculo": "Cita bíblica corta RVR1960 (ej. Salmos 37:5 — Encomienda a Jehová...)",
  "guion": "Guion hablado completo de 30 a 45 segundos con pausas e indicaciones breves [Cámara frontal]",
  "texto_pantalla": ["Frase 1 corta", "Frase 2 corta", "Frase 3 corta", "pulsodefe.org"],
  "caption": "Descripción corta y emotiva para publicar en TikTok con llamado a comentar Amén",
  "hashtags": "#PulsoDeFe #Evangelio #Dios #Fe #PalabraDeDios"
}`;

  const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 25000);
  const parsed = extractJsonBlock(raw);
  if (!parsed?.tema || !parsed?.guion) {
    throw new Error('El agente TikTok no devolvió un guion válido');
  }

  const record = {
    date: today,
    tema: String(parsed.tema).trim().slice(0, 120),
    gancho: String(parsed.gancho || '').trim().slice(0, 240),
    versiculo: String(parsed.versiculo || '').trim().slice(0, 320),
    guion: String(parsed.guion).trim().slice(0, 2500),
    texto_pantalla: Array.isArray(parsed.texto_pantalla) ? parsed.texto_pantalla.map((s) => String(s).trim()).filter(Boolean).slice(0, 6) : [],
    caption: String(parsed.caption || '').trim().slice(0, 600),
    hashtags: String(parsed.hashtags || '#PulsoDeFe #Fe #Dios').trim().slice(0, 200),
    updatedAt: new Date().toISOString()
  };

  setConfigValue('daily_tiktok_date', today);
  setConfigValue('daily_tiktok_json', JSON.stringify(record));
  const nextHist = history.filter((h) => h.date !== today).concat([{ date: today, tema: record.tema }]).slice(-60);
  setConfigValue('daily_tiktok_history_json', JSON.stringify(nextHist));
  return record;
}

apiRouter.get('/admin/daily-tiktok', requireAdmin, async (_req, res) => {
  try {
    const tiktok = await generateDailyTikTokContent(false);
    res.json({ ok: true, tiktok });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/daily-tiktok/refresh', requireAdmin, async (req, res) => {
  try {
    const tema = String((req.body && req.body.tema) || '').trim();
    const tiktok = await generateDailyTikTokContent(true, tema);
    res.json({ ok: true, tiktok });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

let tiktokVideoJob = { status: 'idle', startedAt: null, result: null, error: null };

apiRouter.post('/admin/daily-tiktok/video', requireAdmin, async (req, res) => {
  if (tiktokVideoJob.status === 'rendering') {
    return res.json({ ok: true, status: 'rendering', startedAt: tiktokVideoJob.startedAt });
  }
  const estilo = String((req.body && req.body.estilo) || 'auto').trim();
  const sendTg = !req.body || req.body.sendTelegram !== false;

  tiktokVideoJob = { status: 'rendering', startedAt: Date.now(), result: null, error: null };
  res.json({ ok: true, status: 'rendering', startedAt: tiktokVideoJob.startedAt });

  (async () => {
    try {
      const tiktok = await generateDailyTikTokContent(false);
      const { outPath, duration, style, brollSource, voiceEngine } = await buildTikTokVideo(tiktok, __dirname, {
        estilo,
        pexelsApiKey: getPexelsApiKey(),
        elevenlabsApiKey: getElevenLabsApiKey()
      });
      let telegramSent = false;
      if (sendTg) {
        const cap = `🎬 ${tiktok.tema} (${style} · ${brollSource})\n\n${tiktok.caption}\n${tiktok.hashtags}`;
        const r = await sendTelegramVideo(outPath, cap);
        telegramSent = Boolean(r && r.sent);
      }
      tiktokVideoJob = {
        status: 'done',
        startedAt: tiktokVideoJob.startedAt,
        result: { ok: true, duration, style, brollSource, voiceEngine, telegramSent, downloadUrl: '/api/admin/daily-tiktok/video' },
        error: null
      };
    } catch (err) {
      tiktokVideoJob = {
        status: 'error',
        startedAt: tiktokVideoJob.startedAt,
        result: null,
        error: err.message || 'Error al renderizar video'
      };
    }
  })();
});

apiRouter.get('/admin/daily-tiktok/video-status', requireAdmin, (_req, res) => {
  res.json({ ok: true, ...tiktokVideoJob });
});

apiRouter.get('/admin/daily-tiktok/video', requireAdmin, (_req, res) => {
  const videoPath = path.join(__dirname, 'data', 'tiktok-hoy.mp4');
  if (!fs.existsSync(videoPath)) {
    return res.status(404).json({ ok: false, error: 'Aún no se ha generado el video de hoy.' });
  }
  res.download(videoPath, 'pulso-de-fe-tiktok.mp4');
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
          updatedHtml = updatedHtml.replace(r.target, () => r.replacement);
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

function isIndividualWaJid(jid) {
  const clean = String(jid || '').trim();
  if (!clean || clean.endsWith('@g.us') || clean.endsWith('@broadcast') || clean.includes('@newsletter')) {
    return false;
  }
  return /^\d{7,20}@s\.whatsapp\.net$/.test(clean);
}

function normalizeIndividualWaTargets(rawInput) {
  const rawList = Array.isArray(rawInput)
    ? rawInput
    : String(rawInput || '').split(/[\n,;]+/);

  const unique = new Set();
  for (const item of rawList) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    if (trimmed.endsWith('@g.us') || trimmed.endsWith('@broadcast') || trimmed.includes('@newsletter')) {
      continue;
    }
    const digits = trimmed.replace(/@s\.whatsapp\.net$/i, '').replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 20) {
      unique.add(`${digits}@s.whatsapp.net`);
    }
  }
  return Array.from(unique);
}

function readWaGroups() {
  if (!fs.existsSync(WA_GROUPS_PATH)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(WA_GROUPS_PATH, 'utf8'));
    const list = Array.isArray(data.jids) ? data.jids : [];
    return normalizeIndividualWaTargets(list);
  } catch {
    return [];
  }
}

apiRouter.get('/admin/whatsapp-grupos', requireAdmin, (_req, res) => {
  res.json({ ok: true, jids: readWaGroups() });
});

apiRouter.post('/admin/whatsapp-grupos', requireAdmin, (req, res) => {
  const jids = normalizeIndividualWaTargets(req.body?.jids);
  fs.writeFileSync(WA_GROUPS_PATH, JSON.stringify({ jids }, null, 2), 'utf8');
  res.json({ ok: true, jids });
});

apiRouter.post('/admin/whatsapp-send-daily', requireAdmin, async (_req, res) => {
  const jids = readWaGroups().filter(isIndividualWaJid);
  if (!jids.length) {
    return res.status(400).json({ ok: false, error: 'No hay números individuales configurados para WhatsApp (los grupos están excluidos).' });
  }
  let daily;
  try {
    daily = await generateDailyAgentContent(false);
  } catch (err) {
    return res.status(502).json({ ok: false, error: `No se pudo obtener el versículo de hoy: ${err.message}` });
  }
  const verse = String(daily.versiculo || '').trim();
  const cita = String(daily.cita || '').trim();
  if (!verse || !cita) {
    return res.status(502).json({ ok: false, error: 'La API diaria no devolvió el versículo y la cita completos.' });
  }
  const text = [
    '📖 *Versículo del Día — Pulso de Fe*',
    '',
    `_"${verse}"_`,
    `— *${cita}* (RV1960)`,
    '',
    '🙏 Lee la Biblia y pide oración en: https://pulsodefe.org'
  ].join('\n');

  const wabotUrl = process.env.WABOT_URL || 'http://127.0.0.1:8001';
  let sent = 0;
  let failed = 0;
  for (const jid of jids) {
    if (!isIndividualWaJid(jid)) continue;
    try {
      const r = await fetch(`${wabotUrl}/api/chat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jid, text }),
        signal: AbortSignal.timeout(10000)
      });
      if (r.ok) sent++;
      else failed++;
    } catch {
      failed++;
    }
  }
  res.json({ ok: true, sent, failed, total: jids.length });
});

let telegramBotHandle = null;

apiRouter.post('/admin/telegram-send-daily', requireAdmin, async (req, res) => {
  const force = req.body?.force !== false;
  if (!telegramBotHandle || typeof telegramBotHandle.sendDailyDevotional !== 'function') {
    return res.status(503).json({ ok: false, error: 'El bot de Telegram aún se está iniciando.' });
  }
  try {
    const result = await telegramBotHandle.sendDailyDevotional({ force, ignoreHour: true });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json(result);
  } catch (err) {
    res.status(502).json({ ok: false, error: `Error enviando a Telegram: ${err.message}` });
  }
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
    aiEnabled: Boolean(getGeminiApiKey() || getGroqApiKey()),
    wabotOnline,
    uptimeSeconds: Math.floor(process.uptime())
  });
});

const ALLOWED_BIBLE_VERSIONS = new Set(['RV1960', 'NTV', 'LBLA', 'RV2004', 'BTX3', 'PDT', 'NTBT', 'KJV', 'NKJV', 'ESV', 'NLT']);
const BIBLE_BOOK_NAMES = [
  'Génesis', 'Éxodo', 'Levítico', 'Números', 'Deuteronomio', 'Josué', 'Jueces', 'Rut',
  '1 Samuel', '2 Samuel', '1 Reyes', '2 Reyes', '1 Crónicas', '2 Crónicas', 'Esdras', 'Nehemías',
  'Ester', 'Job', 'Salmos', 'Proverbios', 'Eclesiastés', 'Cantares', 'Isaías', 'Jeremías',
  'Lamentaciones', 'Ezequiel', 'Daniel', 'Oseas', 'Joel', 'Amós', 'Abdías', 'Jonás', 'Miqueas',
  'Nahúm', 'Habacuc', 'Sofonías', 'Hageo', 'Zacarías', 'Malaquías', 'Mateo', 'Marcos', 'Lucas',
  'Juan', 'Hechos', 'Romanos', '1 Corintios', '2 Corintios', 'Gálatas', 'Efesios', 'Filipenses',
  'Colosenses', '1 Tesalonicenses', '2 Tesalonicenses', '1 Timoteo', '2 Timoteo', 'Tito', 'Filemón',
  'Hebreos', 'Santiago', '1 Pedro', '2 Pedro', '1 Juan', '2 Juan', '3 Juan', 'Judas', 'Apocalipsis'
];

function parseBibleBook(value) {
  const raw = String(value || '').trim();
  if (/^\d{1,2}$/.test(raw)) return Number(raw);
  const normalized = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es')
    .replace(/[^a-z0-9]/g, '');
  const index = BIBLE_BOOK_NAMES.findIndex((name) =>
    name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^a-z0-9]/g, '') === normalized
  );
  return index < 0 ? NaN : index + 1;
}

const AUDIO_CACHE_DIR = path.join(DATA_DIR, 'audio-cache');
fs.mkdirSync(AUDIO_CACHE_DIR, { recursive: true });

apiRouter.get('/biblia-audio', limitMedia, async (req, res) => {
  const rawText = String(req.query.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
  const lang = req.query.lang === 'en' ? 'en' : 'es';
  if (!rawText) return res.status(400).json({ ok: false, error: 'Texto requerido.' });

  const cacheKey = crypto.createHash('sha256').update(`${lang}:${rawText}`).digest('hex').slice(0, 24);
  const cachedFile = path.join(AUDIO_CACHE_DIR, `${lang}-${cacheKey}.mp3`);

  try {
    if (fs.existsSync(cachedFile) && fs.statSync(cachedFile).size > 512) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(cachedFile);
    }

    const voice = lang === 'en' ? 'en-US-AndrewNeural' : (process.env.EDGE_TTS_VOICE || 'es-CR-JuanNeural');
    try {
      await execFileAsync('/usr/local/bin/edge-tts', [
        '--voice', voice,
        '--text', rawText,
        '--write-media', cachedFile
      ], { timeout: 25000 });
      if (fs.existsSync(cachedFile) && fs.statSync(cachedFile).size > 512) {
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.sendFile(cachedFile);
      }
    } catch (edgeErr) {
      console.warn('biblia-audio edge-tts fallback:', edgeErr.message);
    }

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
    const merged = Buffer.concat(buffers);
    try { fs.writeFileSync(cachedFile, merged); } catch {}
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(merged);
  } catch (err) {
    res.status(502).json({ ok: false, error: 'No se pudo generar el audio: ' + err.message });
  }
});

apiRouter.get('/testimonios', (_req, res) => {
  const rows = db.prepare('SELECT id, nombre, ciudad, titulo, mensaje, created_at FROM testimonios WHERE aprobado = 1 ORDER BY id DESC LIMIT 12').all();
  res.json({ ok: true, testimonios: rows });
});

apiRouter.post('/testimonios', limitWrite, async (req, res) => {
  const turnstileCheck = await externalApis.verifyTurnstileToken(req.body?.turnstileToken || req.body?.['cf-turnstile-response'], getClientIp(req));
  if (!turnstileCheck.ok) {
    return res.status(400).json({ ok: false, error: turnstileCheck.error });
  }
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
  notifyWhatsAppOwner(
    `✨ *Nuevo Testimonio en Pulso de Fe*\n` +
    `👤 *De:* ${nombre}${ciudad ? ` (${ciudad})` : ''}\n` +
    (titulo ? `📌 *Título:* ${titulo}\n` : '') +
    `💬 *Testimonio:* "${mensaje.slice(0, 300)}"`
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

apiRouter.get('/biblia-pack/:version', (req, res) => {
  const version = String(req.params.version || '').toUpperCase();
  if (!ALLOWED_BIBLE_VERSIONS.has(version)) {
    return res.status(400).json({ ok: false, error: 'Versión inválida.' });
  }
  const rows = db
    .prepare('SELECT book, chapter, verses_json FROM bible_chapters WHERE version = ? ORDER BY book ASC, chapter ASC')
    .all(version);
  const chapters = [];
  for (const r of rows) {
    try {
      const verses = JSON.parse(r.verses_json);
      if (Array.isArray(verses) && verses.length) {
        chapters.push({ book: r.book, chapter: r.chapter, verses });
      }
    } catch {}
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.json({ ok: true, version, total: chapters.length, chapters });
});

apiRouter.get('/biblia/:version/:book/:chapter', async (req, res) => {
  const version = String(req.params.version || '').toUpperCase();
  const book = parseBibleBook(req.params.book);
  const chapter = Number(req.params.chapter);
  if (!ALLOWED_BIBLE_VERSIONS.has(version) || !Number.isInteger(book) || book < 1 || book > 66 || !Number.isInteger(chapter) || chapter < 1 || chapter > 150) {
    return res.status(400).json({ ok: false, error: 'Parámetros inválidos.' });
  }
  const savedChapter = db.prepare(
    'SELECT verses_json FROM bible_chapters WHERE version = ? AND book = ? AND chapter = ?'
  ).get(version, book, chapter);
  if (savedChapter) {
    try {
      const verses = JSON.parse(savedChapter.verses_json);
      if (Array.isArray(verses) && verses.length) {
        return res.json({ ok: true, verses, cached: true });
      }
    } catch {}
  }
  try {
    const resp = await fetch(`https://bolls.life/get-text/${version}/${book}/${chapter}/`, { signal: AbortSignal.timeout(8000) });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const verses = await resp.json();
    if (!Array.isArray(verses) || !verses.length) throw new Error('Capítulo vacío');
    db.prepare(`
      INSERT INTO bible_chapters (version, book, chapter, verses_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(version, book, chapter) DO UPDATE SET
        verses_json = excluded.verses_json,
        updated_at = excluded.updated_at
    `).run(version, book, chapter, JSON.stringify(verses), new Date().toISOString());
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

apiRouter.get('/musica', limitMedia, async (req, res) => {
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


// ==================== ACADEMIAS ONLINE ====================
function slugifyAcademy(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || ('curso-' + Date.now());
}

function seedAcademiasIfEmpty() {
  const countRow = db.prepare('SELECT COUNT(*) AS c FROM academias_cursos').get();
  if (countRow && countRow.c > 0) return;

  const insertCurso = db.prepare(`
    INSERT INTO academias_cursos (slug, titulo, subtitulo, descripcion, nivel, duracion_estimada, instructor, imagen, orden, publicado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertLeccion = db.prepare(`
    INSERT INTO academias_lecciones (curso_id, numero, titulo, resumen, contenido, versiculo_clave, video_url, duracion_min, quiz_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const c1 = insertCurso.run(
    'fundamentos-de-la-fe',
    'Fundamentos de la Fe Cristiana',
    'Primeros pasos firmes en tu caminar con Jesús',
    'Un recorrido claro y práctico por las verdades esenciales del Evangelio: la salvación por gracia, la nueva vida, la oración diaria, la lectura bíblica y la vida en comunidad.',
    'Inicial',
    '4 lecciones · 45 min',
    'Evangelista Santiago Delgado',
    '/img/hero-esperanza.jpg',
    1
  ).lastInsertRowid;

  insertLeccion.run(
    c1, 1,
    'El amor de Dios y la salvación por gracia',
    'Comprende por qué la salvación es un regalo y no el resultado de nuestros méritos.',
    'La Biblia enseña que Dios nos amó primero, aun cuando estábamos lejos de Él. Muchas personas creen que deben ser perfectas para acercarse a Dios, pero el Evangelio anuncia lo contrario: Cristo murió por nosotros siendo aún pecadores.\n\nLa salvación no se compra con buenas obras ni con ritos religiosos; se recibe por fe en Jesucristo. Las buenas obras no son la raíz de la salvación, sino el fruto natural de un corazón transformado por Su amor.\n\nHoy puedes descansar en la certeza de que, si confías en Jesús como tu Señor y Salvador, tus pecados han sido perdonados y tienes paz con Dios.',
    'Porque por gracia sois salvos por medio de la fe; y esto no de vosotros, pues es don de Dios; no por obras, para que nadie se gloríe. — Efesios 2:8-9',
    '', 12,
    JSON.stringify([
      { pregunta: 'Según Efesios 2:8-9, ¿cómo recibimos la salvación?', opciones: ['Por medio de nuestras buenas obras', 'Por gracia, mediante la fe en Jesús', 'Cumpliendo tradiciones humanas'], correcta: 1 },
      { pregunta: '¿Qué papel cumplen las buenas obras en el creyente?', opciones: ['Son el fruto de una vida transformada', 'Sirven para pagar los pecados pasados', 'No tienen importancia'], correcta: 0 }
    ])
  );

  insertLeccion.run(
    c1, 2,
    'La nueva vida en Cristo',
    'Qué significa nacer de nuevo y cómo caminar en libertad espiritual.',
    'Cuando recibimos a Cristo, no solo obtenemos perdón: recibimos una nueva naturaleza. El apóstol Pablo declara que si alguno está en Cristo, nueva criatura es.\n\nEsto implica dejar atrás la culpa del pasado y permitir que el Espíritu Santo renueve nuestra manera de pensar, hablar y amar. Habrá luchas y tentaciones, pero ahora cuentas con la presencia de Dios dentro de ti para vencer.\n\nCada día es una oportunidad para elegir obedecer la Palabra y reflejar el carácter de Jesús en tu hogar, trabajo y estudios.',
    'De modo que si alguno está en Cristo, nueva criatura es; las cosas viejas pasaron; he aquí todas son hechas nuevas. — 2 Corintios 5:17',
    '', 10,
    JSON.stringify([
      { pregunta: '¿Qué ocurre cuando una persona está en Cristo según 2 Corintios 5:17?', opciones: ['Es hecha nueva criatura', 'Sigue exactamente igual por dentro', 'Ya nunca enfrenta pruebas'], correcta: 0 },
      { pregunta: '¿Quién fortalece al creyente para vivir esta nueva vida?', opciones: ['La fuerza de voluntad propia únicamente', 'El Espíritu Santo', 'La opinión de los demás'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c1, 3,
    'Cómo orar y escuchar a Dios en la Biblia',
    'Construye un hábito sencillo y real de devoción diaria.',
    'La relación con Dios crece mediante dos pilares: la oración (hablar con Él) y la Biblia (escuchar Su voz). No necesitas palabras rebuscadas para orar; Dios escucha un corazón sincero.\n\nUn método práctico para comenzar es dedicar 10 minutos cada mañana: lee un capítulo breve (por ejemplo, del Evangelio de Juan o los Salmos), subraya un versículo que te hable y ora respondiendo a ese pasaje.\n\nLa constancia vale más que la duración. Unos minutos diarios con Dios transforman tu paz interior y tus decisiones.',
    'Lámpara es a mis pies tu palabra, y lumbrera a mi camino. — Salmos 119:105',
    '', 12,
    JSON.stringify([
      { pregunta: '¿Cuáles son los dos pilares principales de la comunión diaria con Dios?', opciones: ['Oración y lectura de la Biblia', 'Ayuno continuo y aislamiento', 'Escuchar solo opiniones externas'], correcta: 0 },
      { pregunta: '¿Qué recomienda Salmos 119:105 que es la Palabra de Dios?', opciones: ['Un libro antiguo sin uso práctico', 'Lámpara a nuestros pies y lumbrera al camino', 'Solo una historia cultural'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c1, 4,
    'La iglesia, el bautismo y el servicio',
    'Por qué Dios nos diseñó para crecer en familia espiritual.',
    'Nadie fue llamado a vivir la fe en solitario. Así como una brasa separada del fuego se enfría rápido, el creyente necesita congregarse para ser animado, enseñado y sostenido en amor.\n\nEl bautismo en agua es el paso público de obediencia mediante el cual declaras que has muerto al pecado y resucitado con Cristo. Además, Dios te ha dado dones para servir a otros y compartir el Evangelio.\n\nBusca una iglesia sana donde se enseñe la Biblia con fidelidad y comprométete a crecer junto a tus hermanos en la fe.',
    'No dejando de congregarnos, como algunos tienen por costumbre, sino exhortándonos; y tanto más, cuanto veis que aquel día se acerca. — Hebreos 10:25',
    '', 11,
    JSON.stringify([
      { pregunta: '¿Qué representa el bautismo en agua?', opciones: ['Un requisito para ganar dinero', 'Un paso público de fe y obediencia a Cristo', 'Un evento meramente social'], correcta: 1 },
      { pregunta: '¿Por qué es importante congregarse según Hebreos 10:25?', opciones: ['Para exhortarnos y animarnos unos a otros en la fe', 'Solo por costumbre', 'Para competir entre miembros'], correcta: 0 }
    ])
  );

  const c2 = insertCurso.run(
    'como-estudiar-la-biblia',
    'Cómo Estudiar la Biblia',
    'Método práctico de observación, interpretación y aplicación',
    'Aprende a leer y estudiar cualquier pasaje de las Escrituras con claridad, evitando sacar versículos de contexto y extrayendo enseñanzas prácticas para tu vida.',
    'Intermedio',
    '4 lecciones · 50 min',
    'Evangelista Santiago Delgado',
    '/img/biblia-oracion.jpg',
    2
  ).lastInsertRowid;

  insertLeccion.run(
    c2, 1,
    'Observación: ¿Qué dice el texto?',
    'Aprende a leer con atención los detalles antes de sacar conclusiones.',
    'El primer paso del estudio bíblico inductivo es observar cuidadosamente lo que el texto realmente dice, sin apresurarse. Hazte preguntas básicas: ¿Quién habla? ¿A quién le escribe? ¿Qué verbos o palabras se repiten?\n\nObserva también los conectores lógicos como "por tanto", "porque", "pero" o "para que", pues ellos revelan la idea central del autor.\n\nLeer el pasaje dos o tres veces en voz alta o en una traducción fiel como la Reina-Valera 1960 te ayudará a notar detalles que antes pasabas por alto.',
    'Procura con diligencia presentarte a Dios aprobado, como obrero que no tiene de qué avergonzarse, que usa bien la palabra de verdad. — 2 Timoteo 2:15',
    '', 12,
    JSON.stringify([
      { pregunta: '¿Cuál es el objetivo del primer paso (Observación)?', opciones: ['Inventar significados ocultos', 'Ver exactamente qué dice el texto y sus detalles', 'Saltar directo a opinar sin leer'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c2, 2,
    'Interpretación: ¿Qué significa en su contexto?',
    'Descubre la intención original del autor bíblico.',
    'Un texto fuera de contexto se convierte en un pretexto. Para interpretar bien un versículo, siempre lee los párrafos anteriores y posteriores, e identifica el género literario (historia, poesía/Salmos, profecía, evangelio o epístola).\n\nPregúntate: ¿Qué significó este mensaje para los primeros oyentes? La Biblia no puede significar hoy algo que jamás pudo haber significado para quienes la recibieron originalmente.\n\nAdemás, recuerda la regla de oro: la Escritura interpreta a la Escritura. Un pasaje claro siempre ilumina uno más difícil.',
    'Entendiendo primero esto, que ninguna profecía de la Escritura es de interpretación privada. — 2 Pedro 1:20',
    '', 13,
    JSON.stringify([
      { pregunta: '¿Cuál es la mejor manera de evitar sacar un versículo de contexto?', opciones: ['Leer solo la mitad del versículo', 'Leer los párrafos anteriores y posteriores y considerar el género literario', 'Buscar frases sueltas'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c2, 3,
    'Aplicación: ¿Cómo lo vivo hoy?',
    'Pasa del conocimiento intelectual a la obediencia transformadora.',
    'El fin último de estudiar la Biblia no es llenar la cabeza de datos, sino transformar el corazón y la conducta. Santiago nos recuerda que debemos ser hacedores de la Palabra y no tan solamente oidores.\n\nAl terminar tu lectura, pregúntate: ¿Hay aquí una promesa para creer, un mandato para obedecer, un pecado que confesar o un ejemplo que seguir?\n\nEscribe una acción concreta y medible para aplicar ese pasaje durante las próximas 24 horas.',
    'Pero sed hacedores de la palabra, y no tan solamente oidores, engañándoos a vosotros mismos. — Santiago 1:22',
    '', 12,
    JSON.stringify([
      { pregunta: 'Según Santiago 1:22, ¿qué debemos hacer con la Palabra?', opciones: ['Solo memorizarla sin practicarla', 'Ser hacedores (ponerla en práctica)', 'Dejarla únicamente para los domingos'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c2, 4,
    'Referencias cruzadas y promesas bíblicas',
    'Conecta toda la Biblia alrededor de Cristo.',
    'Aunque la Biblia tiene 66 libros escritos a lo largo de más de 1.500 años, tiene un solo Autor divino y un tema central: la redención en Jesucristo.\n\nUsar referencias cruzadas te permite ver cómo un tema —como la paz, el perdón o la fe— se desarrolla desde el Antiguo hasta el Nuevo Testamento.\n\nPuedes apoyarte en la sección de Biblia Online y Promesas de Pulso de Fe para comparar pasajes y atesorarlos en tu memoria.',
    'Y comenzando desde Moisés, y siguiendo por todos los profetas, les declaraba en todas las Escrituras lo que de él decían. — Lucas 24:27',
    '', 13,
    JSON.stringify([
      { pregunta: '¿Cuál es el tema central que une todas las Escrituras?', opciones: ['La historia política antigua', 'Jesucristo y su obra redentora', 'Reglas de etiqueta'], correcta: 1 }
    ])
  );

  const c3 = insertCurso.run(
    'vida-de-oracion',
    'Vida de Oración y Fortaleza Espiritual',
    'Aprende a orar con fe, paz e intercesión efectiva',
    'Profundiza en el modelo del Padrenuestro, vence la ansiedad entregando tus cargas a Dios y aprende a interceder por tu familia y tu comunidad.',
    'Intermedio',
    '3 lecciones · 35 min',
    'Evangelista Santiago Delgado',
    '/img/conectate-oracion.jpg',
    3
  ).lastInsertRowid;

  insertLeccion.run(
    c3, 1,
    'El Padrenuestro como modelo de oración',
    'Estructura tu oración diaria siguiendo la enseñanza de Jesús.',
    'Cuando los discípulos pidieron a Jesús: "Señor, enséñanos a orar", Él les dio el Padrenuestro no como una repetición mecánica, sino como un mapa espiritual.\n\nComienza con adoración y cercanía ("Padre nuestro"), continúa con rendición a Su voluntad ("Venga tu reino, hágase tu voluntad"), sigue con petición diaria ("El pan nuestro"), perdón ("Perdónanos... como también nosotros perdonamos") y protección espiritual ("No nos metas en tentación").\n\nOrar siguiendo este orden alinea nuestro corazón con el de Dios antes de presentar nuestras necesidades.',
    'Vosotros, pues, oraréis así: Padre nuestro que estás en los cielos, santificado sea tu nombre. — Mateo 6:9',
    '', 12,
    JSON.stringify([
      { pregunta: '¿Con qué actitud comienza el modelo del Padrenuestro?', opciones: ['Exigiendo respuestas inmediatas', 'Reconociendo la paternidad y santidad de Dios', 'Quejándose de los problemas'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c3, 2,
    'Vencer la ansiedad mediante la oración',
    'Cambia la preocupación por la paz de Dios que guarda la mente.',
    'La ansiedad intenta convencernos de que debemos controlar el futuro con nuestras propias fuerzas. Pablo propone el antídoto divino en Filipenses 4:6-7: llevar cada inquietud en oración y ruego, pero siempre "con acción de gracias".\n\nDar gracias antes de ver la respuesta es un acto de fe que recuerda la fidelidad pasada de Dios. La promesa es hermosa: la paz de Dios actuará como un centinela guardando tu corazón y tus pensamientos.',
    'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias. — Filipenses 4:6',
    '', 12,
    JSON.stringify([
      { pregunta: 'Según Filipenses 4:6, ¿qué debe acompañar siempre nuestras peticiones?', opciones: ['El temor', 'La acción de gracias', 'La impaciencia'], correcta: 1 }
    ])
  );

  insertLeccion.run(
    c3, 3,
    'Intercesión por la familia y la comunidad',
    'Conviértete en un puente de bendición orando por otros.',
    'Interceder es ponerse en la brecha a favor de otra persona delante de Dios. La oración intercesora por nuestros hijos, cónyuge, padres, vecinos y autoridades tiene un impacto real.\n\nNo te desanimes si no ves cambios inmediatos; Jesús enseñó a orar siempre y no desmayar. Lleva una lista sencilla de cinco personas por las que orarás cada día de la semana y celebra cada respuesta de Dios.',
    'La oración eficaz del justo puede mucho. — Santiago 5:16',
    '', 11,
    JSON.stringify([
      { pregunta: '¿Qué significa interceder en oración?', opciones: ['Orar únicamente por uno mismo', 'Orar y clamar a Dios a favor de otras personas', 'Hablar mal de alguien'], correcta: 1 }
    ])
  );
}

seedAcademiasIfEmpty();

function seedExtraAcademiasCourses() {
  const existsStmt = db.prepare('SELECT id FROM academias_cursos WHERE slug = ?');
  const insertCurso = db.prepare(`
    INSERT INTO academias_cursos (slug, titulo, subtitulo, descripcion, nivel, duracion_estimada, instructor, imagen, orden, publicado)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const insertLeccion = db.prepare(`
    INSERT INTO academias_lecciones (curso_id, numero, titulo, resumen, contenido, versiculo_clave, video_url, duracion_min, quiz_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  if (!existsStmt.get('paz-familia-hogar')) {
    const c4 = insertCurso.run(
      'paz-familia-hogar',
      'Paz para el Corazón y la Familia',
      'Principios bíblicos para sanar el alma y edificar un hogar firme',
      'Descubre cómo la paz de Cristo, el perdón genuino, la comunicación amorosa y la sabiduría bíblica restauran las relaciones familiares y fortalecen tu hogar.',
      'Inicial',
      '4 lecciones · 45 min',
      'Evangelista Santiago Delgado',
      '/img/paz-aguas.jpg',
      4
    ).lastInsertRowid;

    insertLeccion.run(
      c4, 1,
      'Cristo como el fundamento del hogar',
      'Edifica tu casa sobre la roca firme de la Palabra de Dios.',
      'Jesús comparó la vida sabia con una casa construida sobre la roca: las lluvias y los vientos llegan para todos, pero solo permanece en pie aquello que tiene un cimiento sólido.\n\nEn el hogar, poner a Cristo en el centro no significa ausencia de pruebas, sino tener dirección, humildad y gracia en medio de cada temporada. Cuando una familia ora junta y busca el consejo de Dios, construye un refugio de paz.\n\nEsta semana comienza con un paso sencillo: bendice en oración el nombre de cada miembro de tu casa antes de dormir.',
      'Si Jehová no edificare la casa, en vano trabajan los que la edifican. — Salmos 127:1',
      '', 11,
      JSON.stringify([
        { pregunta: 'Según Mateo 7 y Salmos 127:1, ¿qué sostiene a un hogar en medio de las tormentas?', opciones: ['Evitar cualquier problema', 'Edificar sobre Cristo y Su Palabra', 'Tener siempre la razón en cada discusión'], correcta: 1 }
      ])
    );

    insertLeccion.run(
      c4, 2,
      'El poder sanador del perdón en familia',
      'Suelta el rencor y abre paso a la restauración interior.',
      'Muchas heridas profundas nacen dentro de las relaciones más cercanas. Guardar amargura nunca castiga a quien nos hirió; en cambio, apaga nuestra paz y endurece el corazón.\n\nPerdonar a la manera de Cristo no significa justificar el mal ni tolerar abuso, sino entregar la deuda a Dios y negarse a vivir en venganza. Cuando elegimos perdonar como fuimos perdonados, el Espíritu Santo trae libertad real.\n\nPide hoy al Señor que te muestre si existe alguna raíz de resentimiento que debas rendirle en oración.',
      'Antes sed benignos unos con otros, misericordiosos, perdonándoos unos a otros, como Dios también os perdonó a vosotros en Cristo. — Efesios 4:32',
      '', 12,
      JSON.stringify([
        { pregunta: 'Según Efesios 4:32, ¿cuál es el modelo para perdonar a otros?', opciones: ['Esperar a que nunca vuelvan a equivocarse', 'Perdonar como Dios nos perdonó en Cristo', 'Ignorar los sentimientos para siempre'], correcta: 1 }
      ])
    );

    insertLeccion.run(
      c4, 3,
      'Palabras que dan vida y sabiduría al hablar',
      'Transforma el ambiente de tu casa con respuestas blandas y escucha atenta.',
      'La Biblia enseña que en la lengua hay poder para edificar o para herir. Una respuesta áspera enciende el conflicto, mientras que una respuesta blanda apaga la ira y abre espacio al entendimiento.\n\nSantiago aconseja ser "pronto para oír, tardo para hablar, tardo para airarse". Antes de responder en un momento tenso, respira profundo, ora en silencio y pregúntate si tus palabras van a sanar o a lastimar.\n\nProponte hoy expresar al menos dos palabras sinceras de gratitud o afirmación a alguien de tu familia.',
      'La blanda respuesta quita la ira; mas la palabra áspera hace subir el furor. — Proverbios 15:1',
      '', 11,
      JSON.stringify([
        { pregunta: '¿Qué produce una respuesta blanda según Proverbios 15:1?', opciones: ['Aumenta la discusión', 'Quita la ira y trae calma', 'Demuestra debilidad'], correcta: 1 }
      ])
    );

    insertLeccion.run(
      c4, 4,
      'Descansando en Dios frente a las preocupaciones',
      'Cambia el desgaste emocional por confianza diaria en el Pastor.',
      'Las responsabilidades económicas, la salud y el cuidado de los hijos pueden agotar el corazón. Sin embargo, Jesús nos invita a no llevar esas cargas solos, sino a echar toda ansiedad sobre Él porque Él tiene cuidado de nosotros.\n\nEstablecer pequeños hábitos de paz —leer un Salmo en la mañana, agradecer por tres bendiciones del día y entregar a Dios lo que escapa de tu control— renueva la mente y protege el clima espiritual del hogar.',
      'Echando toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros. — 1 Pedro 5:7',
      '', 11,
      JSON.stringify([
        { pregunta: 'Según 1 Pedro 5:7, ¿por qué podemos echar toda ansiedad sobre Dios?', opciones: ['Porque Él tiene cuidado de nosotros', 'Porque no debemos trabajar', 'Porque los problemas desaparecen al instante'], correcta: 0 }
      ])
    );
  }

  if (!existsStmt.get('evangelismo-testimonio-diario')) {
    const c5 = insertCurso.run(
      'evangelismo-testimonio-diario',
      'Evangelismo y Testimonio Cotidiano',
      'Comparte la esperanza de Jesús con naturalidad, amor y claridad',
      'Aprende a contar tu testimonio en dos minutos, responder preguntas con mansedumbre y usar tus conversaciones y redes sociales para llevar luz y esperanza a otros.',
      'Intermedio',
      '4 lecciones · 45 min',
      'Evangelista Santiago Delgado',
      '/img/senda-proposito.jpg',
      5
    ).lastInsertRowid;

    insertLeccion.run(
      c5, 1,
      'El corazón compasivo de Jesús por las personas',
      'Evangelizar comienza por amar y ver a cada persona como Dios la ve.',
      'Jesús nunca trató a las personas como un proyecto ni como una estadística; los Evangelios dicen que al ver a las multitudes "tuvo compasión de ellas, porque estaban desamparadas y dispersas".\n\nCompartir el Evangelio no es ganar una discusión, sino ofrecer agua viva a quien tiene sed. Cuando nuestro motor es el amor de Cristo, desaparece la presión y nace una cercanía genuina.\n\nOra hoy pidiendo a Dios que te muestre una persona cercana que necesite una palabra de ánimo esta semana.',
      'Y al ver las multitudes, tuvo compasión de ellas; porque estaban desamparadas y dispersas como ovejas que no tienen pastor. — Mateo 9:36',
      '', 11,
      JSON.stringify([
        { pregunta: '¿Cuál era la motivación central de Jesús al acercarse a las multitudes?', opciones: ['Ganar debates intelectuales', 'La compasión y el amor genuino', 'Buscar popularidad'], correcta: 1 }
      ])
    );

    insertLeccion.run(
      c5, 2,
      'Cómo contar tu testimonio en 2 minutos',
      'Una estructura sencilla y auténtica que cualquiera puede entender.',
      'Nadie puede debatir lo que Dios ha hecho en tu vida. Al igual que el hombre sanado en Marcos 5, Jesús te invita a contar "cuán grandes cosas el Señor ha hecho contigo".\n\nPuedes organizar tu testimonio en tres partes breves: 1) Cómo era tu vida o qué vacío sentías antes; 2) Cómo conociste a Jesús y decidiste confiar en Él; 3) Qué paz, propósito o cambio real estás viviendo hoy.\n\nEvita lenguaje religioso difícil y habla con sinceridad: el centro de tu historia siempre es la gracia de Cristo.',
      'Vete a tu casa, a los tuyos, y cuéntales cuán grandes cosas el Señor ha hecho contigo, y cómo ha tenido misericordia de ti. — Marcos 5:19',
      '', 12,
      JSON.stringify([
        { pregunta: '¿Quién debe ser siempre el centro de nuestro testimonio personal?', opciones: ['Nuestros propios logros', 'La gracia y obra de Jesucristo', 'Detalles técnicos teológicos'], correcta: 1 }
      ])
    );

    insertLeccion.run(
      c5, 3,
      'Responder con mansedumbre y respeto',
      'Escucha primero y presenta el Evangelio con claridad y gracia.',
      'Primera de Pedro 3:15 nos anima a estar siempre preparados para presentar defensa de la esperanza que hay en nosotros, "pero con mansedumbre y reverencia".\n\nEscuchar con paciencia las dudas o heridas de otra persona abre puertas que las discusiones cierran. Si no sabes una respuesta, es totalmente válido decir: "Qué buena pregunta, déjame estudiarla en la Biblia y lo conversamos".\n\nLa gentileza y la coherencia de vida hablan tan fuerte como nuestras palabras.',
      'Estad siempre preparados para presentar defensa con mansedumbre y reverencia ante todo el que os demande razón de la esperanza que hay en vosotros. — 1 Pedro 3:15',
      '', 11,
      JSON.stringify([
        { pregunta: 'Según 1 Pedro 3:15, ¿con qué actitud debemos dar razón de nuestra fe?', opciones: ['Con mansedumbre y reverencia', 'Con enojo y superioridad', 'Evitando hablar de Cristo'], correcta: 0 }
      ])
    );

    insertLeccion.run(
      c5, 4,
      'Siembra esperanza en el mundo digital y presencial',
      'Convierte WhatsApp, redes sociales y tu entorno diario en canales de luz.',
      'Hoy millones de personas buscan alivio para la ansiedad, la soledad o el dolor desde su teléfono celular. Compartir un versículo a tiempo, enviar una oración breve por WhatsApp o invitar a alguien a una célula o iglesia puede marcar un antes y un después.\n\nRecuerda la promesa de la Escritura: nosotros sembramos y regamos con fidelidad, pero es Dios quien da el crecimiento. Nunca subestimes el alcance de una semilla compartida con fe.',
      'Yo planté, Apolos regó; pero el crecimiento lo ha dado Dios. — 1 Corintios 3:6',
      '', 11,
      JSON.stringify([
        { pregunta: 'Según 1 Corintios 3:6, ¿quién produce el crecimiento espiritual en las personas?', opciones: ['Solo nuestra elocuencia', 'Dios, mientras nosotros sembramos con fidelidad', 'Los algoritmos de redes sociales'], correcta: 1 }
      ])
    );
  }
}

seedExtraAcademiasCourses();

apiRouter.get('/academias/cursos', (_req, res) => {
  try {
    const cursos = db.prepare(`
      SELECT c.*,
        (SELECT COUNT(*) FROM academias_lecciones l WHERE l.curso_id = c.id) AS total_lecciones,
        (SELECT COUNT(*) FROM academias_inscripciones i WHERE i.curso_id = c.id) AS total_inscritos
      FROM academias_cursos c
      WHERE c.publicado = 1
      ORDER BY c.orden ASC, c.id ASC
    `).all();
    res.json({ ok: true, cursos });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.get('/academias/cursos/:slug', (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const curso = db.prepare('SELECT * FROM academias_cursos WHERE slug = ? AND publicado = 1').get(slug);
    if (!curso) return res.status(404).json({ ok: false, error: 'Curso no encontrado.' });
    const lecciones = db.prepare('SELECT * FROM academias_lecciones WHERE curso_id = ? ORDER BY numero ASC, id ASC').all(curso.id)
      .map((l) => {
        let quiz = [];
        try { quiz = JSON.parse(l.quiz_json || '[]'); } catch {}
        return { ...l, quiz };
      });
    res.json({ ok: true, curso, lecciones });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/academias/inscribirse', (req, res) => {
  try {
    const body = req.body || {};
    const cursoSlug = String(body.curso_slug || '').trim();
    const nombre = cleanText(body.nombre, 80);
    const contacto = cleanText(body.contacto, 120);
    if (!cursoSlug) return res.status(400).json({ ok: false, error: 'Falta el curso.' });
    if (!nombre || nombre.length < 2) return res.status(400).json({ ok: false, error: 'Escribe tu nombre completo.' });

    const curso = db.prepare('SELECT id, slug, titulo FROM academias_cursos WHERE slug = ? AND publicado = 1').get(cursoSlug);
    if (!curso) return res.status(404).json({ ok: false, error: 'Curso no encontrado.' });

    if (contacto) {
      const existing = db.prepare('SELECT * FROM academias_inscripciones WHERE curso_id = ? AND lower(contacto) = lower(?)').get(curso.id, contacto);
      if (existing) {
        const progreso = db.prepare('SELECT leccion_id, nota_quiz, completado_at FROM academias_progreso WHERE inscripcion_id = ?').all(existing.id);
        return res.json({ ok: true, recovered: true, inscripcion: existing, progreso });
      }
    }

    let codigo = '';
    for (let i = 0; i < 6; i++) {
      const candidate = 'PDF-' + crypto.randomBytes(2).toString('hex').toUpperCase();
      const dup = db.prepare('SELECT id FROM academias_inscripciones WHERE codigo_acceso = ?').get(candidate);
      if (!dup) { codigo = candidate; break; }
    }
    if (!codigo) codigo = 'PDF-' + Date.now().toString(36).toUpperCase().slice(-5);

    const result = db.prepare(
      'INSERT INTO academias_inscripciones (curso_id, nombre, contacto, codigo_acceso) VALUES (?, ?, ?, ?)'
    ).run(curso.id, nombre, contacto, codigo);

    const inscripcion = db.prepare('SELECT * FROM academias_inscripciones WHERE id = ?').get(result.lastInsertRowid);
    res.json({ ok: true, inscripcion, progreso: [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.get('/academias/progreso', (req, res) => {
  try {
    const codigo = String(req.query.codigo || '').trim().toUpperCase();
    if (!codigo) return res.status(400).json({ ok: false, error: 'Ingresa tu código de acceso.' });
    const inscripcion = db.prepare(`
      SELECT i.*, c.slug AS curso_slug, c.titulo AS curso_titulo
      FROM academias_inscripciones i
      JOIN academias_cursos c ON c.id = i.curso_id
      WHERE upper(i.codigo_acceso) = ?
    `).get(codigo);
    if (!inscripcion) return res.status(404).json({ ok: false, error: 'Código no encontrado.' });
    const progreso = db.prepare('SELECT leccion_id, nota_quiz, completado_at FROM academias_progreso WHERE inscripcion_id = ?').all(inscripcion.id);
    res.json({ ok: true, inscripcion, progreso });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/academias/progreso', (req, res) => {
  try {
    const body = req.body || {};
    const codigo = String(body.codigo || '').trim().toUpperCase();
    const leccionId = Number(body.leccion_id);
    const notaQuiz = Math.max(0, Math.min(100, Number(body.nota_quiz ?? 100) || 0));
    if (!codigo || !Number.isInteger(leccionId) || leccionId <= 0) {
      return res.status(400).json({ ok: false, error: 'Datos de progreso inválidos.' });
    }
    const inscripcion = db.prepare('SELECT * FROM academias_inscripciones WHERE upper(codigo_acceso) = ?').get(codigo);
    if (!inscripcion) return res.status(404).json({ ok: false, error: 'Inscripción no encontrada.' });

    const leccion = db.prepare('SELECT id, curso_id FROM academias_lecciones WHERE id = ?').get(leccionId);
    if (!leccion || leccion.curso_id !== inscripcion.curso_id) {
      return res.status(400).json({ ok: false, error: 'La lección no corresponde a este curso.' });
    }

    db.prepare(`
      INSERT INTO academias_progreso (inscripcion_id, leccion_id, completado, nota_quiz, completado_at)
      VALUES (?, ?, 1, ?, datetime('now'))
      ON CONFLICT(inscripcion_id, leccion_id) DO UPDATE SET
        completado = 1,
        nota_quiz = MAX(academias_progreso.nota_quiz, excluded.nota_quiz),
        completado_at = datetime('now')
    `).run(inscripcion.id, leccionId, notaQuiz);

    const progreso = db.prepare('SELECT leccion_id, nota_quiz, completado_at FROM academias_progreso WHERE inscripcion_id = ?').all(inscripcion.id);
    const total = db.prepare('SELECT COUNT(*) AS c FROM academias_lecciones WHERE curso_id = ?').get(inscripcion.curso_id).c;
    const completadas = progreso.length;
    const porcentaje = total > 0 ? Math.round((completadas / total) * 100) : 0;

    res.json({ ok: true, progreso, completadas, total, porcentaje });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin Academias
apiRouter.get('/admin/academias/cursos', requireAdmin, (_req, res) => {
  try {
    const cursos = db.prepare(`
      SELECT c.*,
        (SELECT COUNT(*) FROM academias_inscripciones i WHERE i.curso_id = c.id) AS total_inscritos
      FROM academias_cursos c
      ORDER BY c.orden ASC, c.id ASC
    `).all();
    const leccionesStmt = db.prepare('SELECT * FROM academias_lecciones WHERE curso_id = ? ORDER BY numero ASC, id ASC');
    for (const c of cursos) {
      c.lecciones = leccionesStmt.all(c.id);
    }
    res.json({ ok: true, cursos });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/academias/cursos', requireAdmin, (req, res) => {
  try {
    const b = req.body || {};
    const titulo = cleanText(b.titulo, 120);
    if (!titulo) return res.status(400).json({ ok: false, error: 'El título es obligatorio.' });
    const slug = slugifyAcademy(b.slug || titulo);
    const r = db.prepare(`
      INSERT INTO academias_cursos (slug, titulo, subtitulo, descripcion, nivel, duracion_estimada, instructor, imagen, orden, publicado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      slug,
      titulo,
      cleanText(b.subtitulo, 180),
      cleanText(b.descripcion, 1000),
      cleanText(b.nivel || 'Inicial', 40),
      cleanText(b.duracion_estimada || '4 lecciones', 60),
      cleanText(b.instructor || 'Evangelista Santiago Delgado', 80),
      cleanText(b.imagen || '/img/biblia-pulsodefe.jpg', 250),
      Number(b.orden || 0) || 0,
      b.publicado === false || b.publicado === 0 ? 0 : 1
    );
    const curso = db.prepare('SELECT * FROM academias_cursos WHERE id = ?').get(r.lastInsertRowid);
    res.json({ ok: true, curso });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.put('/admin/academias/cursos/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const cur = db.prepare('SELECT * FROM academias_cursos WHERE id = ?').get(id);
    if (!cur) return res.status(404).json({ ok: false, error: 'Curso no encontrado.' });
    db.prepare(`
      UPDATE academias_cursos SET
        titulo = ?, subtitulo = ?, descripcion = ?, nivel = ?, duracion_estimada = ?, instructor = ?, imagen = ?, orden = ?, publicado = ?
      WHERE id = ?
    `).run(
      cleanText(b.titulo ?? cur.titulo, 120),
      cleanText(b.subtitulo ?? cur.subtitulo, 180),
      cleanText(b.descripcion ?? cur.descripcion, 1000),
      cleanText(b.nivel ?? cur.nivel, 40),
      cleanText(b.duracion_estimada ?? cur.duracion_estimada, 60),
      cleanText(b.instructor ?? cur.instructor, 80),
      cleanText(b.imagen ?? cur.imagen, 250),
      Number(b.orden ?? cur.orden) || 0,
      b.publicado === false || b.publicado === 0 ? 0 : 1,
      id
    );
    res.json({ ok: true, curso: db.prepare('SELECT * FROM academias_cursos WHERE id = ?').get(id) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.delete('/admin/academias/cursos/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM academias_cursos WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.post('/admin/academias/lecciones', requireAdmin, (req, res) => {
  try {
    const b = req.body || {};
    const cursoId = Number(b.curso_id);
    const titulo = cleanText(b.titulo, 150);
    const contenido = String(b.contenido || '').trim();
    if (!cursoId || !titulo || !contenido) {
      return res.status(400).json({ ok: false, error: 'Curso, título y contenido son obligatorios.' });
    }
    const maxNum = db.prepare('SELECT COALESCE(MAX(numero), 0) AS m FROM academias_lecciones WHERE curso_id = ?').get(cursoId).m;
    const numero = Number(b.numero) > 0 ? Number(b.numero) : (maxNum + 1);
    let quizJson = '[]';
    if (Array.isArray(b.quiz)) quizJson = JSON.stringify(b.quiz);
    else if (typeof b.quiz_json === 'string' && b.quiz_json.trim()) quizJson = b.quiz_json.trim();

    const r = db.prepare(`
      INSERT INTO academias_lecciones (curso_id, numero, titulo, resumen, contenido, versiculo_clave, video_url, duracion_min, quiz_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cursoId,
      numero,
      titulo,
      cleanText(b.resumen, 240),
      contenido.slice(0, 12000),
      cleanText(b.versiculo_clave, 300),
      cleanText(b.video_url, 300),
      Number(b.duracion_min || 10) || 10,
      quizJson
    );
    res.json({ ok: true, leccion: db.prepare('SELECT * FROM academias_lecciones WHERE id = ?').get(r.lastInsertRowid) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.put('/admin/academias/lecciones/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const cur = db.prepare('SELECT * FROM academias_lecciones WHERE id = ?').get(id);
    if (!cur) return res.status(404).json({ ok: false, error: 'Lección no encontrada.' });
    let quizJson = cur.quiz_json;
    if (Array.isArray(b.quiz)) quizJson = JSON.stringify(b.quiz);
    else if (typeof b.quiz_json === 'string') quizJson = b.quiz_json.trim() || '[]';

    db.prepare(`
      UPDATE academias_lecciones SET
        numero = ?, titulo = ?, resumen = ?, contenido = ?, versiculo_clave = ?, video_url = ?, duracion_min = ?, quiz_json = ?
      WHERE id = ?
    `).run(
      Number(b.numero ?? cur.numero) || cur.numero,
      cleanText(b.titulo ?? cur.titulo, 150),
      cleanText(b.resumen ?? cur.resumen, 240),
      String(b.contenido ?? cur.contenido).trim().slice(0, 12000),
      cleanText(b.versiculo_clave ?? cur.versiculo_clave, 300),
      cleanText(b.video_url ?? cur.video_url, 300),
      Number(b.duracion_min ?? cur.duracion_min) || 10,
      quizJson,
      id
    );
    res.json({ ok: true, leccion: db.prepare('SELECT * FROM academias_lecciones WHERE id = ?').get(id) });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.delete('/admin/academias/lecciones/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM academias_lecciones WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

apiRouter.get('/admin/academias/inscritos', requireAdmin, (_req, res) => {
  try {
    const inscritos = db.prepare(`
      SELECT i.id, i.nombre, i.contacto, i.codigo_acceso, i.created_at,
        c.titulo AS curso_titulo, c.slug AS curso_slug,
        (SELECT COUNT(*) FROM academias_progreso p WHERE p.inscripcion_id = i.id) AS completadas,
        (SELECT COUNT(*) FROM academias_lecciones l WHERE l.curso_id = i.curso_id) AS total_lecciones
      FROM academias_inscripciones i
      JOIN academias_cursos c ON c.id = i.curso_id
      ORDER BY i.id DESC
      LIMIT 150
    `).all();
    res.json({ ok: true, inscritos });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});


apiRouter.get('/radio/stream', (req, res) => {
  radioBroadcaster.handleStream(req, res);
});

apiRouter.get('/radio/now-playing', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(radioBroadcaster.getStatus());
});

apiRouter.post('/admin/radio/skip', requireAdmin, (_req, res) => {
  radioBroadcaster.skipCurrent();
  res.json({ ok: true });
});

apiRouter.post('/admin/radio/pause', requireAdmin, (req, res) => {
  const paused = radioBroadcaster.togglePause(req.body?.paused);
  res.json({ ok: true, paused, status: radioBroadcaster.getStatus() });
});

apiRouter.post('/admin/radio/jingle', requireAdmin, (req, res) => {
  const played = radioBroadcaster.playJingleNow(req.body?.index || 0);
  res.json({ ok: played, status: radioBroadcaster.getStatus() });
});

apiRouter.post('/admin/radio/add-youtube', requireAdmin, async (req, res) => {
  const url = String((req.body && req.body.url) || '').trim();
  const title = String((req.body && req.body.title) || '').trim().replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').slice(0, 60);
  if (!/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
    return res.status(400).json({ ok: false, error: 'URL de YouTube inválida.' });
  }
  try {
    const { execFile } = require('child_process');
    const { promisify } = require('util');
    const execFileAsync = promisify(execFile);
    const outTemplate = title
      ? path.join(radioBroadcaster.tracksDir, `${title}.%(ext)s`)
      : path.join(radioBroadcaster.tracksDir, `%(title).60s.%(ext)s`);
    await execFileAsync('/usr/local/bin/yt-dlp', [
      '-x', '--audio-format', 'mp3', '--audio-quality', '5',
      '--no-playlist', '--max-filesize', '25M',
      '-o', outTemplate,
      url
    ], { timeout: 120000 });
    res.json({ ok: true, status: radioBroadcaster.getStatus() });
  } catch (err) {
    res.status(502).json({ ok: false, error: 'No se pudo descargar el audio: ' + err.message });
  }
});

apiRouter.delete('/admin/radio/track/:filename', requireAdmin, (req, res) => {
  const name = path.basename(String(req.params.filename || ''));
  const target = path.join(radioBroadcaster.tracksDir, name);
  if (!name || !fs.existsSync(target)) {
    return res.status(404).json({ ok: false, error: 'Pista no encontrada.' });
  }
  fs.unlinkSync(target);
  res.json({ ok: true, status: radioBroadcaster.getStatus() });
});

async function runRadioCuratorAgent(maxToAdd = 2, mood = 'auto') {
  const { execFile } = require('child_process');
  const { promisify } = require('util');
  const execFileAsync = promisify(execFile);

  const hourCR = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Costa_Rica', hour: '2-digit', hour12: false }).format(new Date())) || 12;
  const resolvedMood = mood !== 'auto'
    ? mood
    : (hourCR < 11 ? 'adoracion' : (hourCR < 18 ? 'alegre' : 'paz'));
  const moodDesc = {
    adoracion: 'adoración profunda y devocional para la mañana (suave y reverente)',
    alegre: 'alabanza alegre, júbilo y celebración cristiana',
    paz: 'música cristiana de paz, descanso e instrumental de oración para la noche'
  }[resolvedMood] || 'alabanza y adoración cristiana en español';

  const existing = radioBroadcaster.listTracks();
  const existingTitles = existing.map((t) => t.title).join(', ');
  const prompt = `Eres el Agente DJ de Radio Pulso de Fe 24/7.
Programa un bloque de ${moodDesc}.
Sugiere 3 canciones individuales cristianas evangélicas en español (ej. Miel San Marcos, Marcos Witt, Barak, Montesanto, Christine D'Clario, Un Corazón, Danilo Montero, Alex Campos, Marcela Gándara, Elevation Worship en español).
NO sugieras conciertos completos ni mixes de 1 hora.
NO repitas ninguna de estas ya en lista: ${existingTitles || '(ninguna)'}.
Responde ÚNICAMENTE con un JSON válido:
{ "songs": ["Artista - Nombre de la canción", "Artista - Nombre de la canción", "Artista - Nombre de la canción"] }`;

  const raw = await askGemini([{ role: 'user', parts: [{ text: prompt }] }], PASTORAL_SYSTEM_PROMPT, 15000);
  const parsed = extractJsonBlock(raw);
  const songs = Array.isArray(parsed?.songs) ? parsed.songs.map((s) => String(s).trim()).filter(Boolean) : [];
  if (!songs.length) return { added: [] };

  const added = [];
  for (const query of songs) {
    if (added.length >= maxToAdd) break;
    const safeName = query.replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 55);
    if (!safeName) continue;
    const outPath = path.join(radioBroadcaster.tracksDir, `${safeName}.%(ext)s`);
    try {
      await execFileAsync('/usr/local/bin/yt-dlp', [
        '-x', '--audio-format', 'mp3', '--audio-quality', '5',
        '--no-playlist', '--match-filter', 'duration > 90 & duration < 420',
        '--max-downloads', '1', '--max-filesize', '20M',
        '-o', outPath,
        `ytsearch3:${query} audio oficial`
      ], { timeout: 90000 });
      added.push(safeName);
    } catch (_) {}
  }

  // Mantener máximo 180 pistas (~12 horas sin repetir) para cuidar el espacio en disco
  const updated = radioBroadcaster.listTracks();
  if (updated.length > 180) {
    const withMtime = updated
      .map((t) => ({ ...t, mtime: fs.statSync(path.join(radioBroadcaster.tracksDir, t.filename)).mtimeMs }))
      .sort((a, b) => a.mtime - b.mtime);
    for (const old of withMtime.slice(0, updated.length - 180)) {
      try { fs.unlinkSync(path.join(radioBroadcaster.tracksDir, old.filename)); } catch {}
    }
  }
  return { added, total: radioBroadcaster.listTracks().length };
}

apiRouter.post('/admin/radio/ai-curate', requireAdmin, async (req, res) => {
  try {
    const mood = String((req.body && req.body.mood) || 'auto').trim();
    const result = await runRadioCuratorAgent(2, mood);
    res.json({ ok: true, mood, ...result, status: radioBroadcaster.getStatus() });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message });
  }
});

apiRouter.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Endpoint no encontrado.' });
});

app.use('/api', apiRouter);
app.use('/evangelista/api', apiRouter);

const imgDir = path.join(__dirname, 'img');
// Frontend Astro (opcional): USE_ASTRO=1. Solo sirve las páginas que existan en astro-site/dist;
// el resto sigue con los HTML actuales.
const ASTRO_DIST = path.join(__dirname, 'astro-site', 'dist');
if (process.env.USE_ASTRO === '1' && fs.existsSync(ASTRO_DIST)) {
  app.use(['/_astro', '/evangelista/_astro'], (req, res, next) => {
    req.url = req.url.replace(/^\/evangelista/, '');
    express.static(path.join(ASTRO_DIST, '_astro'), { maxAge: '365d', immutable: true })(req, res, next);
  });
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/evangelista/api')) return next();
    const clean = req.path.replace(/^\/evangelista/, '').replace(/\/+$/, '') || '/';
    if (!/^[a-z0-9-/]*$/i.test(clean)) return next();
    const file = path.join(ASTRO_DIST, clean === '/' ? 'index.html' : `${clean.slice(1)}.html`);
    if (!file.startsWith(ASTRO_DIST + path.sep) || !fs.existsSync(file)) return next();
    if (clean !== '/offline') recordVisit(req, clean);
    res.sendFile(file);
  });
}

app.use('/img', express.static(imgDir, { maxAge: '7d' }));
app.use('/evangelista/img', express.static(imgDir, { maxAge: '7d' }));

app.get(['/favicon.ico', '/evangelista/favicon.ico'], (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=604800');
  res.sendFile(path.join(imgDir, 'favicon-32x32.png'));
});

app.get(
  ['/apple-touch-icon.png', '/apple-touch-icon-precomposed.png', '/evangelista/apple-touch-icon.png'],
  (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.sendFile(path.join(imgDir, 'apple-touch-icon.png'));
  }
);

const indexFile = path.join(__dirname, 'index.html');
const panelFile = path.join(__dirname, 'panel.html');
const bibliaFile = path.join(__dirname, 'biblia.html');
const alabanzaFile = path.join(__dirname, 'alabanza.html');
const oracionAnsiedadFile = path.join(__dirname, 'oracion-ansiedad.html');
const oracionFamiliaFile = path.join(__dirname, 'oracion-familia.html');
const oracionMananaFile = path.join(__dirname, 'oracion-manana.html');
const privacidadFile = path.join(__dirname, 'privacidad.html');
const terminosFile = path.join(__dirname, 'terminos.html');
const cookiesFile = path.join(__dirname, 'cookies.html');
const recursosFile = path.join(__dirname, 'recursos.html');
const cultoPruebaFuegoFile = path.join(__dirname, 'culto-a-prueba-de-fuego.html');
const celulaVillaLigiaFile = path.join(__dirname, 'celula-villa-ligia.html');
const evangelioFile = path.join(__dirname, 'evangelio.html');
const promesasFile = path.join(__dirname, 'promesas.html');
const devocionalesFile = path.join(__dirname, 'devocionales.html');
const congregarseFile = path.join(__dirname, 'congregarse.html');
const oracionFile = path.join(__dirname, 'oracion.html');
const planFeFile = path.join(__dirname, 'plan-de-fe.html');
const testimoniosFile = path.join(__dirname, 'testimonios.html');
const multimediaFile = path.join(__dirname, 'multimedia.html');
const radioFile = path.join(__dirname, 'radio.html');

app.get(['/evangelio', '/evangelio/', '/evangelista/evangelio', '/evangelista/evangelio/'], (req, res) => {
  recordVisit(req, '/evangelio', 'Visitó El Evangelio');
  res.sendFile(evangelioFile);
});

app.get(['/radio', '/radio/', '/evangelista/radio', '/evangelista/radio/'], (req, res) => {
  recordVisit(req, '/radio', 'Escuchó Radio Pulso de Fe 24/7');
  res.sendFile(radioFile);
});

app.get(['/promesas', '/promesas/', '/evangelista/promesas', '/evangelista/promesas/'], (req, res) => {
  recordVisit(req, '/promesas', 'Visitó Promesas Bíblicas');
  res.sendFile(promesasFile);
});

app.get(['/devocionales', '/devocionales/', '/evangelista/devocionales', '/evangelista/devocionales/'], (req, res) => {
  recordVisit(req, '/devocionales', 'Visitó Devocionales');
  res.sendFile(devocionalesFile);
});

app.get(['/congregarse', '/congregarse/', '/evangelista/congregarse', '/evangelista/congregarse/'], (req, res) => {
  recordVisit(req, '/congregarse', 'Visitó Dónde Congregarse');
  res.sendFile(congregarseFile);
});

app.get(['/oracion', '/oracion/', '/pedir-oracion', '/pedir-oracion/', '/evangelista/oracion', '/evangelista/oracion/'], (req, res) => {
  recordVisit(req, '/oracion', 'Visitó Pedir Oración / Muro');
  res.sendFile(oracionFile);
});

app.get(['/plan-de-fe', '/plan-de-fe/', '/plan-7-dias', '/plan-7-dias/', '/evangelista/plan-de-fe', '/evangelista/plan-de-fe/'], (req, res) => {
  recordVisit(req, '/plan-de-fe', 'Visitó Plan 7 Días de Fe');
  res.sendFile(planFeFile);
});

app.get(['/testimonios', '/testimonios/', '/evangelista/testimonios', '/evangelista/testimonios/'], (req, res) => {
  recordVisit(req, '/testimonios', 'Visitó Testimonios');
  res.sendFile(testimoniosFile);
});

app.get(['/multimedia', '/multimedia/', '/evangelista/multimedia', '/evangelista/multimedia/'], (req, res) => {
  recordVisit(req, '/multimedia', 'Visitó Videos y Multimedia');
  res.sendFile(multimediaFile);
});

app.get(['/culto-a-prueba-de-fuego', '/culto-a-prueba-de-fuego/', '/evangelista/culto-a-prueba-de-fuego', '/evangelista/culto-a-prueba-de-fuego/'], (req, res) => {
  recordVisit(req, '/culto-a-prueba-de-fuego', 'Visitó Página Culto A Prueba de Fuego');
  res.sendFile(cultoPruebaFuegoFile);
});

app.get(['/celula-villa-ligia', '/celula-villa-ligia/', '/evangelista/celula-villa-ligia', '/evangelista/celula-villa-ligia/'], (req, res) => {
  recordVisit(req, '/celula-villa-ligia', 'Visitó Página Célula Villa Ligia');
  res.sendFile(celulaVillaLigiaFile);
});

app.get(['/llms.txt', '/evangelista/llms.txt'], (_req, res) => {
  res.type('text/plain; charset=utf-8').sendFile(path.join(__dirname, 'public', 'llms.txt'));
});

app.get(['/llms-full.txt', '/evangelista/llms-full.txt'], (_req, res) => {
  res.type('text/plain; charset=utf-8').sendFile(path.join(__dirname, 'public', 'llms-full.txt'));
});

const publicDir = path.join(__dirname, 'public');
const offlineFile = path.join(__dirname, 'offline.html');
const radarFile = path.join(publicDir, 'radar', 'index.html');

app.get(['/radar', '/radar/'], (_req, res) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow'
  });
  res.sendFile(radarFile);
});

app.use(express.static(publicDir, { maxAge: '1h' }));

app.get(['/manifest.json', '/manifest.webmanifest', '/evangelista/manifest.json', '/evangelista/manifest.webmanifest'], (_req, res) => {
  res.type('application/manifest+json; charset=utf-8').sendFile(path.join(publicDir, 'manifest.webmanifest'));
});

app.get(['/sw.js', '/evangelista/sw.js'], (_req, res) => {
  res.set({
    'Content-Type': 'application/javascript; charset=utf-8',
    'Service-Worker-Allowed': '/',
    'Cache-Control': 'no-cache, no-store, must-revalidate'
  });
  res.sendFile(path.join(publicDir, 'sw.js'));
});

app.get(['/pwa-client.js', '/evangelista/pwa-client.js'], (_req, res) => {
  res.type('application/javascript; charset=utf-8').sendFile(path.join(publicDir, 'pwa-client.js'));
});

app.get(['/offline.html', '/offline', '/evangelista/offline'], (_req, res) => {
  res.sendFile(offlineFile);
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
    const canonicalUrl = `https://pulsodefe.org/${slug}`;
    const descMeta = `${g.titulo} en Pulso de Fe: ${g.intro} ${g.versiculo}`;
    res.type('html').send(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${g.titulo} | Pulso de Fe — Evangelista Santiago Delgado</title><meta name="description" content="${escapeHtml(descMeta)}"><meta name="robots" content="index, follow"><link rel="canonical" href="${canonicalUrl}"><meta property="og:site_name" content="Pulso de Fe"><meta property="og:title" content="${escapeHtml(g.titulo)} | Pulso de Fe"><meta property="og:description" content="${escapeHtml(g.intro)}"><meta property="og:url" content="${canonicalUrl}"><meta property="og:image" content="https://pulsodefe.org/img/hero-pulsodefe.jpg"><script src="https://cdn.tailwindcss.com"></script></head><body class="bg-slate-950 text-slate-200 min-h-screen flex items-center justify-center p-6"><main class="max-w-2xl w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-10 space-y-6 shadow-2xl"><span class="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">${g.badge} · Pulso de Fe</span><h1 class="text-3xl sm:text-4xl font-serif font-bold text-white">${g.titulo}</h1><p class="text-slate-300 leading-relaxed">${g.intro}</p><blockquote class="italic text-amber-300 border-l-2 border-amber-500 pl-4 py-1">${g.versiculo}</blockquote><div class="p-5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2"><h2 class="text-sm font-bold uppercase tracking-wider text-amber-400">Oración Guiada</h2><p class="italic text-slate-200 leading-relaxed">${g.oracion}</p></div><div class="space-y-2"><h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Pasos para hoy</h3><ul class="list-disc list-inside text-sm text-slate-300 space-y-1">${g.pasos.map((p) => `<li>${p}</li>`).join('')}</ul></div><div class="pt-4 border-t border-slate-800 flex flex-wrap gap-3 justify-between items-center"><a href="${backHref}" class="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">← Volver a Pulso de Fe</a><a href="https://www.youtube.com/@PulsodeFe-ofc" target="_blank" rel="noopener" class="text-xs text-rose-400 hover:text-rose-300 font-semibold">▶️ YouTube @PulsodeFe-ofc</a></div></main><script src="/pulso-radar.js" defer></script></body></html>`);
  }
);

app.get(['/privacidad', '/privacidad/', '/evangelista/privacidad', '/evangelista/privacidad/'], (_req, res) => {
  res.sendFile(privacidadFile);
});

app.get(['/terminos', '/terminos/', '/terminos-de-uso', '/terminos-de-uso/', '/evangelista/terminos', '/evangelista/terminos/'], (_req, res) => {
  res.sendFile(terminosFile);
});

app.get(['/cookies', '/cookies/', '/evangelista/cookies', '/evangelista/cookies/'], (_req, res) => {
  res.sendFile(cookiesFile);
});

app.get(['/recursos', '/recursos/', '/evangelista/recursos', '/evangelista/recursos/'], (req, res) => {
  recordVisit(req, '/recursos');
  res.sendFile(recursosFile);
});

app.get(['/robots.txt', '/evangelista/robots.txt'], (req, res) => {
  const baseUrl = `https://${req.get('host') || 'pulsodefe.org'}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /panel\nDisallow: /radar\nDisallow: /api\nSitemap: ${baseUrl}/sitemap.xml\n`);
});

app.get(['/sitemap.xml', '/evangelista/sitemap.xml'], (req, res) => {
  const baseUrl = `https://${req.get('host') || 'pulsodefe.org'}`;
  const today = getTodayKeyCR();
  const urls = [
    '/',
    '/evangelio',
    '/academias',
    '/promesas',
    '/devocionales',
    '/congregarse',
    '/plan-de-fe',
    '/biblia',
    '/alabanza',
    '/oracion',
    '/testimonios',
    '/multimedia',
    '/radio',
    '/culto-a-prueba-de-fuego',
    '/celula-villa-ligia',
    '/privacidad',
    '/terminos',
    '/cookies',
    '/recursos',
    '/oracion-ansiedad',
    '/oracion-familia',
    '/oracion-manana',
    ...Object.keys(EXTRA_PRAYER_GUIDES).map((k) => `/${k}`)
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${baseUrl}${u}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>${u === '/' ? '1.0' : '0.8'}</priority></url>`).join('\n')}\n</urlset>`;
  res.type('application/xml').send(xml);
});

app.get(['/rss.xml', '/feed.xml', '/evangelista/rss.xml', '/evangelista/feed.xml'], (req, res) => {
  const baseUrl = `https://${req.get('host') || 'pulsodefe.org'}`;
  const today = getTodayKeyCR();
  const promise = getDailyPromise(new Date(`${today}T12:00:00-06:00`));
  let dailyTitle = 'Devocional de Hoy — Pulso de Fe';
  let dailyDesc = promise.reflexion || promise.texto || 'Alimento espiritual diario.';
  try {
    const raw = getConfigValue('daily_agent_json', '');
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.devocionalTitulo) dailyTitle = d.devocionalTitulo;
      if (d && d.devocionalTexto) dailyDesc = d.devocionalTexto;
    }
  } catch (_) {}
  const pubDate = new Date().toUTCString();
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Pulso de Fe — Devocionales y Promesas</title>
    <link>${baseUrl}/</link>
    <description>Palabra diaria, devocionales cristianos y promesas bíblicas del ministerio Pulso de Fe.</description>
    <language>es-cr</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
    <item>
      <title>${escapeHtml(promise.cita || 'Promesa del Día')}</title>
      <link>${baseUrl}/promesas</link>
      <guid isPermaLink="false">promesa-${today}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeHtml(promise.texto || '')}</description>
    </item>
    <item>
      <title>${escapeHtml(dailyTitle)}</title>
      <link>${baseUrl}/devocionales</link>
      <guid isPermaLink="false">devocional-${today}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeHtml(dailyDesc)}</description>
    </item>
  </channel>
</rss>`;
  res.type('application/rss+xml; charset=utf-8').send(rss);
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
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Robots-Tag': 'noindex, nofollow'
  });
  res.sendFile(panelFile);
});

app.get(['/', '/evangelista', '/evangelista/'], (req, res) => {
  recordVisit(req, '/');
  res.sendFile(indexFile);
});

async function getRadarSummaryHtml() {
  const s = getStats();
  const subs = db.prepare('SELECT COUNT(*) AS c FROM tg_suscriptores WHERE active = 1').get().c;
  const today = getTodayKeyCR();
  let radarBlock = '• Radar API: sin datos disponibles';
  const radarToken = getRadarAdminToken();
  if (radarToken) {
    try {
      const headers = { Authorization: `Bearer ${radarToken}` };
      const [ovRes, stRes] = await Promise.all([
        fetch('http://127.0.0.1:3021/api/v1/analytics/overview', { headers, signal: AbortSignal.timeout(5000) }),
        fetch('http://127.0.0.1:3021/api/v1/analytics/stats', { headers, signal: AbortSignal.timeout(5000) })
      ]);
      const ov = ovRes.ok ? await ovRes.json() : null;
      const st = stRes.ok ? await stRes.json() : null;
      if (ov) {
        const topPages = (st?.top_pages || []).slice(0, 3).map((p) => `${escapeHtml(p.page_path)} (${p.views})`).join(', ');
        const topRefs = (st?.top_referrers || []).slice(0, 3).map((r) => `${escapeHtml(r.source)} (${r.sessions})`).join(', ');
        radarBlock =
          `• Activos ahora: <b>${ov.active_now ?? 0}</b> (📱 ${ov.mobile_now ?? 0} móviles)\n` +
          `• Visitantes hoy (Radar): <b>${ov.visitors_today ?? 0}</b> (${ov.events_today ?? 0} vistas)\n` +
          (topPages ? `• Top páginas (7d): ${topPages}\n` : '') +
          (topRefs ? `• Top orígenes (7d): ${topRefs}` : '• Top orígenes (7d): Directo');
      }
    } catch (_) {}
  }
  return (
    `📡 <b>Resumen Pulso de Fe — ${today} (CR)</b>\n\n` +
    `<b>Radar LIVE</b>\n${radarBlock}\n\n` +
    `<b>Ministerio y Panel</b>\n` +
    `• Personas web hoy: <b>${s.visitasHoy}</b> (únicas totales: ${s.visitasUnicas})\n` +
    `• Registros hoy: <b>${s.hoy}</b> | Pendientes por orar: <b>${s.pendientes}</b>\n` +
    `• Peticiones: <b>${s.peticiones}</b> | Decisiones de fe: <b>${s.salvaciones}</b>\n` +
    `• Suscriptores Telegram: <b>${subs}</b>\n\n` +
    `🔗 <a href="https://pulsodefe.org/radar/">Abrir Radar LIVE</a> · <a href="https://pulsodefe.org/panel">Panel Pastoral</a>`
  );
}

const server = http.createServer(app);
const rtmpWss = new WebSocketServer({ noServer: true });
const radioLiveWss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  try {
    const reqUrl = new URL(req.url, 'http://localhost');
    if (reqUrl.pathname === '/ws/rtmp-stream' || reqUrl.pathname === '/evangelista/ws/rtmp-stream') {
      rtmpWss.handleUpgrade(req, socket, head, (ws) => {
        rtmpWss.emit('connection', ws, req, reqUrl);
      });
    } else if (reqUrl.pathname === '/ws/radio-live' || reqUrl.pathname === '/evangelista/ws/radio-live') {
      radioLiveWss.handleUpgrade(req, socket, head, (ws) => {
        radioLiveWss.emit('connection', ws, req, reqUrl);
      });
    } else {
      socket.destroy();
    }
  } catch {
    socket.destroy();
  }
});

radioLiveWss.on('connection', (ws, _req, reqUrl) => {
  const token = (reqUrl.searchParams.get('token') || '').trim();
  if (!checkPassword(token)) {
    ws.close(1008, 'Unauthorized');
    return;
  }
  const title = (reqUrl.searchParams.get('title') || '🎙️ EN VIVO — Mensaje Pastoral').trim();
  radioBroadcaster.startLiveMic(title);
  try { ws.send(JSON.stringify({ type: 'ready', live: true })); } catch {}

  ws.on('message', (data, isBinary) => {
    if (isBinary) {
      radioBroadcaster.feedLiveMicChunk(Buffer.isBuffer(data) ? data : Buffer.from(data));
    }
  });

  ws.on('close', () => {
    radioBroadcaster.stopLiveMic();
  });

  ws.on('error', () => {
    radioBroadcaster.stopLiveMic();
  });
});

rtmpWss.on('connection', (ws, _req, reqUrl) => {
  const rtmpUrl = (reqUrl.searchParams.get('url') || '').trim();
  if (!/^rtmps?:\/\/[^\s]+$/i.test(rtmpUrl)) {
    ws.send(JSON.stringify({ type: 'error', message: 'URL RTMP inválida' }));
    ws.close(1008, 'Invalid RTMP URL');
    return;
  }

  const ffmpegArgs = [
    '-re',
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-tune', 'zerolatency',
    '-pix_fmt', 'yuv420p',
    '-g', '60',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ar', '44100',
    '-f', 'flv',
    rtmpUrl
  ];

  const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try { if (ff.stdin && !ff.stdin.destroyed) ff.stdin.end(); } catch {}
    if (!ff.killed) {
      try { ff.kill('SIGTERM'); } catch {}
      setTimeout(() => { try { if (!ff.killed) ff.kill('SIGKILL'); } catch {} }, 2500).unref();
    }
  };

  ff.stderr.on('data', (chunk) => {
    const line = chunk.toString();
    if (/error|failed|connection refused|invalid/i.test(line) && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'error', message: line.trim().slice(0, 200) }));
    }
  });

  ff.on('error', (err) => {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'error', message: err.message }));
      ws.close(1011, 'ffmpeg error');
    }
    cleanup();
  });

  ff.on('close', () => {
    if (ws.readyState === 1) ws.close();
    cleanup();
  });

  ws.on('message', (data, isBinary) => {
    if (!isBinary || cleaned || !ff.stdin || ff.stdin.destroyed) return;
    try {
      ff.stdin.write(data);
    } catch {
      cleanup();
    }
  });

  ws.on('close', cleanup);
  ws.on('error', cleanup);
});

server.listen(PORT, HOST, () => {
  console.log(`sitio-evangelizacion server listening on http://${HOST}:${PORT}`);
  radioBroadcaster.start();
  if (radioBroadcaster.listTracks().length < 10) {
    runRadioCuratorAgent(3).catch((err) => console.warn('Radio curator init:', err.message));
  }
  cron.schedule('*/30 * * * *', () => {
    const count = radioBroadcaster.listTracks().length;
    if (count < 160) {
      runRadioCuratorAgent(3).catch((err) => console.warn('Radio curator fill:', err.message));
    }
  }, { timezone: 'America/Costa_Rica' });
  cron.schedule('0 */4 * * *', () => {
    runRadioCuratorAgent(1).catch((err) => console.warn('Radio curator cron:', err.message));
  }, { timezone: 'America/Costa_Rica' });
  generateDailyAgentContent(false).catch((err) => console.warn('Daily agent init:', err.message));
  cron.schedule('5 0 * * *', () => {
    generateDailyAgentContent(false).catch((err) => console.warn('Daily agent daily refresh:', err.message));
  }, { timezone: 'America/Costa_Rica' });
  setInterval(() => {
    generateDailyAgentContent(false).catch((err) => console.warn('Daily agent cron:', err.message));
  }, 6 * 60 * 60 * 1000);
  telegramBotHandle = startTelegramBot({
    db,
    getConfigValue,
    setConfigValue,
    askGemini,
    notifyTelegram,
    checkPassword,
    getStats,
    getRadarSummaryHtml,
    escapeHtml,
    plan7Dias: PLAN_7_DIAS,
    pastoralPrompt: PASTORAL_SYSTEM_PROMPT,
    siteUrl: getConfigValue('site_url', process.env.SITE_URL),
    getDailyAgentContent: generateDailyAgentContent
  });
  cron.schedule('0 7 * * *', () => {
    if (telegramBotHandle && typeof telegramBotHandle.sendDailyDevotional === 'function') {
      telegramBotHandle.sendDailyDevotional({ ignoreHour: true }).catch((err) =>
        console.warn('Telegram daily devotional cron:', err.message)
      );
    }
  }, { timezone: 'America/Costa_Rica' });
  cron.schedule('30 7 * * *', async () => {
    try {
      const tk = await generateDailyTikTokContent(false);
      try {
        const { outPath } = await buildTikTokVideo(tk, __dirname, {
          pexelsApiKey: getPexelsApiKey(),
          elevenlabsApiKey: getElevenLabsApiKey()
        });
        const cap = `🎬 ${tk.tema}\n\n${tk.caption}\n${tk.hashtags}`;
        await sendTelegramVideo(outPath, cap);
      } catch (vidErr) {
        console.warn('Daily TikTok video build fallback:', vidErr.message);
        const tgMsg =
          `🎬 <b>Guion TikTok de Hoy (${escapeHtml(tk.date)})</b>\n` +
          `<b>Tema:</b> ${escapeHtml(tk.tema)}\n` +
          `🎯 <b>Gancho (0-3s):</b> ${escapeHtml(tk.gancho)}\n` +
          `📖 <b>Versículo:</b> ${escapeHtml(tk.versiculo)}\n\n` +
          `🎙️ <b>Guion:</b>\n${escapeHtml(tk.guion)}\n\n` +
          `📝 <b>Caption:</b> ${escapeHtml(tk.caption)}\n` +
          `${escapeHtml(tk.hashtags)}`;
        await notifyTelegram(tgMsg);
      }
    } catch (err) {
      console.warn('Daily TikTok agent cron:', err.message);
    }
  }, { timezone: 'America/Costa_Rica' });
  cron.schedule('0 21 * * *', async () => {
    try {
      const html = await getRadarSummaryHtml();
      await notifyTelegram(html);
    } catch (err) {
      console.warn('Nightly Radar Telegram summary error:', err.message);
    }
  }, { timezone: 'America/Costa_Rica' });
});
