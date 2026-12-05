'use strict';
// Sincronización en vivo del Panel de Transmisión (multimedia.html) entre dispositivos.
// Sin dependencias: Server-Sent Events para recibir y POST para enviar.
//
// Modelo de seguridad:
//  - `room` (id público): va en las URLs de salida/OBS; solo permite VER.
//  - `key` (secreta): solo la tienen el panel y los controles remotos; permite ESCRIBIR.
//  - La primera escritura de una sala la reclama con su llave. Crea la sala desde el
//    panel ANTES de compartir las URLs de salida.

const crypto = require('node:crypto');

const ROOM_RE = /^[a-z0-9]{8,32}$/i;
const KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;
const MAX_STATE_BYTES = 480 * 1024;
const MAX_ROOMS = 200;
const MAX_CLIENTS_PER_ROOM = 30;
const IDLE_MS = 12 * 60 * 60 * 1000;
const PING_MS = 20 * 1000;
const POST_WINDOW_MS = 1000;
const POST_MAX_PER_WINDOW = 25;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

function createLive() {
  const rooms = new Map();
  const posts = new Map();
  let latestPublicSlide = null;

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, r] of rooms) {
      if (!r.clients.size && now - r.touched > IDLE_MS) rooms.delete(id);
    }
    for (const [k, v] of posts) if (now - v.start > POST_WINDOW_MS * 5) posts.delete(k);
    for (const r of rooms.values()) for (const res of r.clients) { try { res.write(': ping\n\n'); } catch { r.clients.delete(res); } }
  }, PING_MS);
  timer.unref();

  function getRoom(id, create) {
    let r = rooms.get(id);
    if (!r && create) {
      if (rooms.size >= MAX_ROOMS) return null;
      r = { keyHash: null, state: null, ver: 0, clients: new Set(), touched: Date.now() };
      rooms.set(id, r);
    }
    return r || null;
  }

  function send(res, event, data) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }
  function presence(r) {
    const msg = { clients: r.clients.size };
    for (const res of r.clients) { try { send(res, 'presence', msg); } catch { r.clients.delete(res); } }
  }

  function stream(roomId, req, res) {
    if (!ROOM_RE.test(roomId)) { res.statusCode = 400; return res.end('sala inválida'); }
    const r = getRoom(roomId, true);
    if (!r) { res.statusCode = 503; return res.end('demasiadas salas'); }
    if (r.clients.size >= MAX_CLIENTS_PER_ROOM) { res.statusCode = 429; return res.end('sala llena'); }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    r.clients.add(res);
    r.touched = Date.now();
    if (r.state) send(res, 'state', { v: r.ver, from: null, state: r.state });
    presence(r);
    req.on('close', () => { r.clients.delete(res); r.touched = Date.now(); presence(r); });
  }

  function snapshot(roomId, res) {
    const r = ROOM_RE.test(roomId) ? getRoom(roomId, false) : null;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(r && r.state ? { v: r.ver, state: r.state } : { v: 0, state: null }));
  }

  // body: { state, from }
  function publish(roomId, key, body, ip) {
    if (!ROOM_RE.test(roomId)) return { status: 400, error: 'sala inválida' };
    if (!KEY_RE.test(String(key || ''))) return { status: 401, error: 'llave requerida' };
    const rl = `${ip}|${roomId}`;
    const now = Date.now();
    let h = posts.get(rl);
    if (!h || now - h.start > POST_WINDOW_MS) h = { start: now, n: 0 };
    h.n += 1; posts.set(rl, h);
    if (h.n > POST_MAX_PER_WINDOW) return { status: 429, error: 'demasiadas actualizaciones' };

    const state = body && body.state;
    if (!state || typeof state !== 'object' || !Array.isArray(state.cues) || typeof state.settings !== 'object') {
      return { status: 400, error: 'estado no válido' };
    }
    if (Buffer.byteLength(JSON.stringify(state)) > MAX_STATE_BYTES) return { status: 413, error: 'estado demasiado grande' };

    const r = getRoom(roomId, true);
    if (!r) return { status: 503, error: 'demasiadas salas' };
    const kh = sha(key);
    if (!r.keyHash) r.keyHash = kh;
    else if (!crypto.timingSafeEqual(r.keyHash, kh)) return { status: 403, error: 'llave incorrecta' };

    r.state = state;
    r.ver += 1;
    r.touched = now;
    try {
      const mode = String(state.mode || 'normal');
      const pg = state.program || state.live || {};
      const cue = Array.isArray(state.cues)
        ? (state.cues.find((c) => c && c.id === pg.cueId) || state.cues[Number(pg.cue) || 0])
        : null;
      const slideIdx = Number(pg.slide) || 0;
      const slide = cue && Array.isArray(cue.slides) ? cue.slides[slideIdx] : null;
      const text = typeof slide === 'string'
        ? slide
        : (slide && typeof slide.text === 'string' ? slide.text : '');
      const ref = slide && typeof slide.ref === 'string' ? slide.ref : '';
      latestPublicSlide = {
        mode,
        title: cue && cue.title ? String(cue.title).slice(0, 120) : 'En Vivo',
        text: String(text || '').slice(0, 800),
        ref: String(ref || '').slice(0, 120),
        updatedAt: new Date().toISOString()
      };
    } catch {}
    const from = typeof body.from === 'string' ? body.from.slice(0, 24) : null;
    for (const res of r.clients) { try { send(res, 'state', { v: r.ver, from, state }); } catch { r.clients.delete(res); } }
    return { status: 200, ok: true, v: r.ver, clients: r.clients.size };
  }

  function getPublicSlide() {
    return latestPublicSlide;
  }

  return { stream, snapshot, publish, getPublicSlide, _rooms: rooms, _stop: () => clearInterval(timer) };
}

// Router de Express: se monta en /api/live y /evangelista/api/live.
function liveRouter(express) {
  const live = createLive();
  const router = express.Router();
  router.get('/public-slide', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, slide: live.getPublicSlide() });
  });
  router.get('/:room/stream', (req, res) => live.stream(req.params.room, req, res));
  router.get('/:room/state', (req, res) => live.snapshot(req.params.room, res));
  router.post('/:room/state', express.json({ limit: '512kb' }), (req, res) => {
    const out = live.publish(req.params.room, req.get('x-sync-key'), req.body, req.ip);
    res.status(out.status).json(out);
  });
  router.live = live;
  return router;
}

module.exports = { createLive, liveRouter };
