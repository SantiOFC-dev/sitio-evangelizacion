'use strict';

/**
 * Módulo de integraciones con APIs externas para Pulso de Fe.
 * Soporta APIs abiertas sin clave (LRCLIB, Deezer, OpenStreetMap/Nominatim)
 * y APIs con clave configurable vía panel (/api/admin/config) o variables de entorno.
 */

const DEFAULT_TIMEOUT_MS = 8000;

async function fetchJson(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'PulsoDeFe/1.0 (+https://pulsodefe.org)',
        ...(options.headers || {})
      }
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = { raw: text };
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function createExternalApiHelpers(getConfigValue) {
  const cfg = (dbKey, envKey, fallback = '') => getConfigValue(dbKey, process.env[envKey] || fallback);

  async function verifyTurnstileToken(token, remoteIp) {
    const secret = cfg('turnstile_secret_key', 'TURNSTILE_SECRET_KEY');
    if (!secret) return { ok: true, skipped: true };
    if (!token) return { ok: false, error: 'Falta verificación anti-spam (Turnstile).' };

    const body = new URLSearchParams({
      secret,
      response: String(token),
      ...(remoteIp ? { remoteip: String(remoteIp) } : {})
    });
    const r = await fetchJson('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    if (r.ok && r.data && r.data.success) {
      return { ok: true };
    }
    return { ok: false, error: 'Verificación anti-spam inválida o expirada.' };
  }

  async function sendTransactionalEmail({ to, subject, html, text }) {
    const resendKey = cfg('resend_api_key', 'RESEND_API_KEY');
    const brevoKey = cfg('brevo_api_key', 'BREVO_API_KEY');
    const fromEmail = cfg('email_from', 'EMAIL_FROM', 'Pulso de Fe <noreply@pulsodefe.org>');

    if (resendKey) {
      const r = await fetchJson('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromEmail,
          to: Array.isArray(to) ? to : [to],
          subject,
          html: html || undefined,
          text: text || undefined
        })
      });
      return { ok: r.ok, provider: 'resend', status: r.status, data: r.data };
    }

    if (brevoKey) {
      const r = await fetchJson('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: 'Pulso de Fe', email: 'noreply@pulsodefe.org' },
          to: (Array.isArray(to) ? to : [to]).map((email) => ({ email })),
          subject,
          htmlContent: html || `<p>${text || ''}</p>`
        })
      });
      return { ok: r.ok, provider: 'brevo', status: r.status, data: r.data };
    }

    return { ok: false, error: 'No hay proveedor de correo configurado (RESEND_API_KEY o BREVO_API_KEY).' };
  }

  async function sendPushNotification({ title, message, url }) {
    const oneSignalAppId = cfg('onesignal_app_id', 'ONESIGNAL_APP_ID');
    const oneSignalKey = cfg('onesignal_rest_key', 'ONESIGNAL_REST_API_KEY');
    if (oneSignalAppId && oneSignalKey) {
      const r = await fetchJson('https://onesignal.com/api/v1/notifications', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${oneSignalKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          app_id: oneSignalAppId,
          included_segments: ['All'],
          headings: { es: title, en: title },
          contents: { es: message, en: message },
          url: url || 'https://pulsodefe.org/'
        })
      });
      return { ok: r.ok, provider: 'onesignal', status: r.status, data: r.data };
    }

    const fcmKey = cfg('fcm_server_key', 'FCM_SERVER_KEY');
    if (fcmKey) {
      const r = await fetchJson('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          Authorization: `key=${fcmKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          to: '/topics/pulsodefe_all',
          notification: { title, body: message },
          data: { url: url || 'https://pulsodefe.org/' }
        })
      });
      return { ok: r.ok, provider: 'fcm', status: r.status, data: r.data };
    }

    return { ok: false, error: 'No hay servicio push configurado (ONESIGNAL_APP_ID/KEY o FCM_SERVER_KEY).' };
  }

  function getIntegrationStatus() {
    return {
      lrclibLyrics: true,
      deezerSearch: true,
      openStreetMapNominatim: true,
      bollsLifeBible: true,
      bibleApiCom: true,
      radioBrowser: true,
      wikipediaContext: true,
      openMeteoWeather: true,
      picsumPhotos: true,
      myMemoryTranslate: true,
      apiBible: Boolean(cfg('api_bible_key', 'API_BIBLE_KEY')),
      youtubeDataApi: Boolean(cfg('youtube_api_key', 'YOUTUBE_API_KEY')),
      spotifyApi: Boolean(cfg('spotify_client_id', 'SPOTIFY_CLIENT_ID') && cfg('spotify_client_secret', 'SPOTIFY_CLIENT_SECRET')),
      pexelsImages: Boolean(cfg('pexels_api_key', 'PEXELS_API_KEY')),
      unsplashImages: Boolean(cfg('unsplash_access_key', 'UNSPLASH_ACCESS_KEY')),
      elevenLabsTts: Boolean(cfg('elevenlabs_api_key', 'ELEVENLABS_API_KEY')),
      geminiAi: Boolean(cfg('gemini_api_key', 'GEMINI_API_KEY')),
      groqAi: Boolean(cfg('groq_api_key', 'GROQ_API_KEY')),
      oneSignalPush: Boolean(cfg('onesignal_app_id', 'ONESIGNAL_APP_ID') && cfg('onesignal_rest_key', 'ONESIGNAL_REST_API_KEY')),
      fcmPush: Boolean(cfg('fcm_server_key', 'FCM_SERVER_KEY')),
      resendEmail: Boolean(cfg('resend_api_key', 'RESEND_API_KEY')),
      brevoEmail: Boolean(cfg('brevo_api_key', 'BREVO_API_KEY')),
      turnstileAntiSpam: Boolean(cfg('turnstile_secret_key', 'TURNSTILE_SECRET_KEY')),
      azuracastRadio: Boolean(cfg('azuracast_url', 'AZURACAST_URL')),
      icecastRadio: Boolean(cfg('icecast_status_url', 'ICECAST_STATUS_URL')),
      sentryMonitoring: Boolean(cfg('sentry_dsn', 'SENTRY_DSN')),
      cloudinaryMedia: Boolean(cfg('cloudinary_cloud_name', 'CLOUDINARY_CLOUD_NAME'))
    };
  }

  return {
    cfg,
    verifyTurnstileToken,
    sendTransactionalEmail,
    sendPushNotification,
    getIntegrationStatus
  };
}

function registerExternalApiRoutes({ apiRouter, requireAdmin, getConfigValue }) {
  const helpers = createExternalApiHelpers(getConfigValue);
  const { cfg, sendTransactionalEmail, sendPushNotification, getIntegrationStatus } = helpers;

  // Estado público de integraciones activas (sin exponer secretos)
  apiRouter.get('/integraciones/estado', (_req, res) => {
    res.json({ ok: true, integrations: getIntegrationStatus() });
  });

  // 1. LRCLIB: Letras sincronizadas gratuitas sin API key
  apiRouter.get('/musica/letras', async (req, res) => {
    const track = String(req.query.track || req.query.q || '').trim();
    const artist = String(req.query.artist || '').trim();
    if (!track) {
      return res.status(400).json({ ok: false, error: 'Indica el nombre de la alabanza (?track=).' });
    }
    try {
      const params = new URLSearchParams({ track_name: track });
      if (artist) params.set('artist_name', artist);
      const exact = await fetchJson(`https://lrclib.net/api/get?${params.toString()}`);
      if (exact.ok && exact.data && (exact.data.plainLyrics || exact.data.syncedLyrics)) {
        return res.json({
          ok: true,
          source: 'lrclib',
          trackName: exact.data.trackName,
          artistName: exact.data.artistName,
          plainLyrics: exact.data.plainLyrics || '',
          syncedLyrics: exact.data.syncedLyrics || ''
        });
      }

      const searchQ = artist ? `${track} ${artist}` : track;
      const search = await fetchJson(`https://lrclib.net/api/search?q=${encodeURIComponent(searchQ)}`);
      const first = Array.isArray(search.data) ? search.data.find((x) => x.plainLyrics || x.syncedLyrics) : null;
      if (!first) {
        return res.status(404).json({ ok: false, error: 'No se encontró letra para esa alabanza.' });
      }
      return res.json({
        ok: true,
        source: 'lrclib',
        trackName: first.trackName,
        artistName: first.artistName,
        plainLyrics: first.plainLyrics || '',
        syncedLyrics: first.syncedLyrics || ''
      });
    } catch (err) {
      return res.status(502).json({ ok: false, error: 'Error consultando letras en LRCLIB.' });
    }
  });

  // 2. Búsqueda musical avanzada: YouTube Data API v3 / Deezer (sin clave)
  apiRouter.get('/musica/buscar-avanzado', async (req, res) => {
    const q = String(req.query.q || 'alabanza cristiana').trim();
    const ytKey = cfg('youtube_api_key', 'YOUTUBE_API_KEY');
    try {
      if (ytKey) {
        const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&q=${encodeURIComponent(q)}&key=${encodeURIComponent(ytKey)}`;
        const yt = await fetchJson(ytUrl);
        if (yt.ok && yt.data && Array.isArray(yt.data.items)) {
          return res.json({
            ok: true,
            source: 'youtube-data-v3',
            items: yt.data.items.map((it) => ({
              id: it.id?.videoId,
              title: it.snippet?.title,
              artist: it.snippet?.channelTitle,
              thumbnail: it.snippet?.thumbnails?.high?.url || it.snippet?.thumbnails?.default?.url,
              url: `https://www.youtube.com/watch?v=${it.id?.videoId}`
            }))
          });
        }
      }

      // Fallback gratuito sin clave: Deezer Public API
      const dz = await fetchJson(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=8`);
      const list = dz.data && Array.isArray(dz.data.data) ? dz.data.data : [];
      return res.json({
        ok: true,
        source: 'deezer',
        items: list.map((it) => ({
          id: String(it.id),
          title: it.title,
          artist: it.artist?.name || '',
          album: it.album?.title || '',
          thumbnail: it.album?.cover_medium || it.album?.cover || '',
          previewUrl: it.preview || '',
          url: it.link || ''
        }))
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'No se pudo consultar el catálogo musical externo.' });
    }
  });

  // 3. API.Bible (complemento a Bolls.life)
  apiRouter.get('/biblia-ext/buscar', async (req, res) => {
    const q = String(req.query.q || '').trim();
    const bibleId = String(req.query.bibleId || '592420522e16049f-01').trim(); // Reina Valera 1909 en API.Bible
    const apiBibleKey = cfg('api_bible_key', 'API_BIBLE_KEY');
    if (!q) return res.status(400).json({ ok: false, error: 'Indica un texto de búsqueda (?q=).' });
    if (!apiBibleKey) {
      return res.status(503).json({
        ok: false,
        needsKey: true,
        error: 'API_BIBLE_KEY no configurada. Usa /api/biblia-buscar/:version (Bolls.life) o configura API.Bible en /panel.'
      });
    }
    try {
      const r = await fetchJson(
        `https://api.scripture.api.bible/v1/bibles/${encodeURIComponent(bibleId)}/search?query=${encodeURIComponent(q)}&limit=15`,
        { headers: { 'api-key': apiBibleKey } }
      );
      if (!r.ok) return res.status(r.status).json({ ok: false, error: 'Error en API.Bible', details: r.data });
      return res.json({ ok: true, source: 'api.bible', data: r.data?.data || {} });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'No se pudo conectar con API.Bible.' });
    }
  });

  // 4. Fondos HD libres (Pexels / Unsplash) para tarjetas y /multimedia
  apiRouter.get('/imagenes/fondos', async (req, res) => {
    const q = String(req.query.q || 'sky light nature peaceful').trim();
    const pexelsKey = cfg('pexels_api_key', 'PEXELS_API_KEY');
    const unsplashKey = cfg('unsplash_access_key', 'UNSPLASH_ACCESS_KEY');

    try {
      if (pexelsKey) {
        const px = await fetchJson(
          `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=8&orientation=landscape`,
          { headers: { Authorization: pexelsKey } }
        );
        if (px.ok && Array.isArray(px.data?.photos)) {
          return res.json({
            ok: true,
            source: 'pexels',
            items: px.data.photos.map((p) => ({
              id: String(p.id),
              url: p.src?.large2x || p.src?.large,
              thumb: p.src?.medium,
              author: p.photographer
            }))
          });
        }
      }

      if (unsplashKey) {
        const un = await fetchJson(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&per_page=8&orientation=landscape`,
          { headers: { Authorization: `Client-ID ${unsplashKey}` } }
        );
        if (un.ok && Array.isArray(un.data?.results)) {
          return res.json({
            ok: true,
            source: 'unsplash',
            items: un.data.results.map((p) => ({
              id: p.id,
              url: p.urls?.regular,
              thumb: p.urls?.small,
              author: p.user?.name || ''
            }))
          });
        }
      }

      // Fallback gratuito sin clave: Picsum Photos (imágenes HD libres)
      const pic = await fetchJson('https://picsum.photos/v2/list?page=1&limit=8');
      if (pic.ok && Array.isArray(pic.data) && pic.data.length) {
        return res.json({
          ok: true,
          source: 'picsum-photos',
          items: pic.data.map((p) => ({
            id: String(p.id),
            url: `https://picsum.photos/id/${p.id}/1280/720`,
            thumb: `https://picsum.photos/id/${p.id}/480/270`,
            author: p.author || 'Picsum'
          }))
        });
      }

      return res.json({
        ok: true,
        source: 'local-fallback',
        items: [
          { id: 'hero', url: '/img/hero-pulsodefe.jpg', thumb: '/img/hero-pulsodefe.jpg', author: 'Pulso de Fe' },
          { id: 'poster', url: '/poster-estudio.jpg', thumb: '/poster-estudio.jpg', author: 'Pulso de Fe' }
        ]
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'No se pudieron obtener fondos externos.' });
    }
  });

  // 5. OpenStreetMap Nominatim: Geocodificación gratuita para congregarse / células
  apiRouter.get('/congregarse/mapa', async (req, res) => {
    const q = String(req.query.q || 'San Isidro de El General, Perez Zeledon, Costa Rica').trim();
    try {
      const r = await fetchJson(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`
      );
      const list = Array.isArray(r.data) ? r.data : [];
      return res.json({
        ok: true,
        source: 'openstreetmap-nominatim',
        results: list.map((it) => ({
          displayName: it.display_name,
          lat: Number(it.lat),
          lon: Number(it.lon)
        }))
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando OpenStreetMap.' });
    }
  });

  // 6. Radio en vivo metadata (AzuraCast / Icecast)
  apiRouter.get('/radio/now-playing', async (_req, res) => {
    const azuraUrl = cfg('azuracast_url', 'AZURACAST_URL');
    const icecastUrl = cfg('icecast_status_url', 'ICECAST_STATUS_URL');
    try {
      if (azuraUrl) {
        const r = await fetchJson(azuraUrl);
        if (r.ok && r.data) {
          return res.json({
            ok: true,
            source: 'azuracast',
            isLive: Boolean(r.data.live?.is_live),
            listeners: r.data.listeners?.current || 0,
            song: r.data.now_playing?.song?.text || 'Radio Pulso de Fe'
          });
        }
      }
      if (icecastUrl) {
        const r = await fetchJson(icecastUrl);
        const src = r.data?.icestats?.source;
        const first = Array.isArray(src) ? src[0] : src;
        if (first) {
          return res.json({
            ok: true,
            source: 'icecast',
            isLive: true,
            listeners: first.listeners || 0,
            song: first.title || first.server_name || 'Radio Pulso de Fe'
          });
        }
      }
      return res.json({
        ok: true,
        source: 'local',
        isLive: true,
        listeners: 0,
        song: 'Radio Pulso de Fe — Alabanza y Palabra 24/7'
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'No se pudo obtener metadata de radio.' });
    }
  });

  // 7. Estado de transmisión en vivo (YouTube Live)
  apiRouter.get('/live/status', async (_req, res) => {
    const ytKey = cfg('youtube_api_key', 'YOUTUBE_API_KEY');
    const channelId = cfg('youtube_channel_id', 'YOUTUBE_CHANNEL_ID');
    if (!ytKey || !channelId) {
      return res.json({ ok: true, source: 'config', isLive: false, configured: false });
    }
    try {
      const r = await fetchJson(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(channelId)}&eventType=live&type=video&key=${encodeURIComponent(ytKey)}`
      );
      const item = Array.isArray(r.data?.items) ? r.data.items[0] : null;
      return res.json({
        ok: true,
        source: 'youtube-live',
        configured: true,
        isLive: Boolean(item),
        videoId: item?.id?.videoId || null,
        title: item?.snippet?.title || null
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'No se pudo verificar transmisión en vivo.' });
    }
  });

  // 8. Admin: Enviar notificación Push (OneSignal / FCM)
  apiRouter.post('/admin/push', requireAdmin, async (req, res) => {
    const title = String(req.body?.title || 'Pulso de Fe').trim().slice(0, 100);
    const message = String(req.body?.message || '').trim().slice(0, 300);
    const url = String(req.body?.url || 'https://pulsodefe.org/').trim();
    if (!message) return res.status(400).json({ ok: false, error: 'El mensaje es obligatorio.' });
    const result = await sendPushNotification({ title, message, url });
    return res.status(result.ok ? 200 : 503).json(result);
  });

  // 9. Admin: Prueba de correo transaccional (Resend / Brevo)
  apiRouter.post('/admin/email/test', requireAdmin, async (req, res) => {
    const to = String(req.body?.to || '').trim();
    if (!to || !to.includes('@')) return res.status(400).json({ ok: false, error: 'Correo destino inválido.' });
    const result = await sendTransactionalEmail({
      to,
      subject: 'Prueba de correo — Pulso de Fe',
      html: '<p>Integración de correo transaccional activa en <strong>Pulso de Fe</strong>.</p>'
    });
    return res.status(result.ok ? 200 : 503).json(result);
  });

  // 10. Radio Browser API (sin clave): emisoras cristianas en vivo
  apiRouter.get('/radio/emisoras', async (req, res) => {
    const tag = String(req.query.q || 'christian').trim();
    const lang = String(req.query.lang || 'spanish').trim();
    try {
      const url = `https://de1.api.radio-browser.info/json/stations/search?tag=${encodeURIComponent(tag)}&language=${encodeURIComponent(lang)}&limit=10&hidebroken=true&order=votes&reverse=true`;
      const r = await fetchJson(url);
      const list = Array.isArray(r.data) ? r.data : [];
      return res.json({
        ok: true,
        source: 'radio-browser',
        stations: list.map((s) => ({
          id: s.stationuuid,
          name: s.name,
          country: s.country,
          streamUrl: s.url_resolved || s.url,
          favicon: s.favicon || '',
          bitrate: s.bitrate || 0
        }))
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando Radio Browser.' });
    }
  });

  // 11. Wikipedia REST API (sin clave): contexto histórico/bíblico
  apiRouter.get('/biblia/contexto', async (req, res) => {
    const q = String(req.query.q || 'Jerusalén').trim();
    try {
      const r = await fetchJson(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`);
      if (!r.ok || !r.data || !r.data.extract) {
        return res.status(404).json({ ok: false, error: 'No se encontró contexto enciclopédico para ese término.' });
      }
      return res.json({
        ok: true,
        source: 'wikipedia-es',
        title: r.data.title,
        description: r.data.description || '',
        extract: r.data.extract,
        thumbnail: r.data.thumbnail?.source || '',
        url: r.data.content_urls?.desktop?.page || ''
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando Wikipedia.' });
    }
  });

  // 12. Bible-API.com (sin clave): consulta rápida de pasajes
  apiRouter.get('/biblia-rapida', async (req, res) => {
    const ref = String(req.query.ref || 'Juan 3:16').trim();
    const translation = String(req.query.translation || 'almeida').trim();
    try {
      const r = await fetchJson(`https://bible-api.com/${encodeURIComponent(ref)}?translation=${encodeURIComponent(translation)}`);
      if (!r.ok || !r.data || !r.data.text) {
        return res.status(404).json({ ok: false, error: 'Pasaje no encontrado en Bible-API.' });
      }
      return res.json({
        ok: true,
        source: 'bible-api.com',
        reference: r.data.reference,
        translation: r.data.translation_name,
        text: r.data.text.trim()
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando Bible-API.' });
    }
  });

  // 13. Open-Meteo (sin clave): clima para cultos y células
  apiRouter.get('/congregarse/clima', async (req, res) => {
    const lat = Number(req.query.lat) || 9.391021;
    const lon = Number(req.query.lon) || -83.707245;
    try {
      const r = await fetchJson(
        `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&timezone=America%2FCosta_Rica`
      );
      if (!r.ok || !r.data || !r.data.current) {
        return res.status(502).json({ ok: false, error: 'No se pudo obtener el clima.' });
      }
      return res.json({
        ok: true,
        source: 'open-meteo',
        current: r.data.current,
        units: r.data.current_units || {}
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando Open-Meteo.' });
    }
  });

  // 14. MyMemory Translation API (sin clave): traducción rápida ES/EN/PT
  apiRouter.get('/traducir', async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 500);
    const langpair = String(req.query.langpair || 'es|en').trim();
    if (!q) return res.status(400).json({ ok: false, error: 'Indica el texto a traducir (?q=).' });
    try {
      const r = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(langpair)}`);
      const translated = r.data?.responseData?.translatedText;
      if (!r.ok || !translated) {
        return res.status(502).json({ ok: false, error: 'No se pudo traducir el texto.' });
      }
      return res.json({
        ok: true,
        source: 'mymemory',
        translatedText: translated
      });
    } catch (_) {
      return res.status(502).json({ ok: false, error: 'Error consultando MyMemory.' });
    }
  });

  return helpers;
}

function normalizeIp(ip) {
  const raw = String(ip || '').trim();
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  return raw;
}

function isPrivateOrLocalIp(ip) {
  const clean = normalizeIp(ip);
  if (!clean) return false;
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
  if (clean.startsWith('10.') || clean.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (/^(fc|fd|fe80:)/i.test(clean)) return true;
  return false;
}

function isOpenPublicReadPath(reqPath) {
  return (
    reqPath.startsWith('/public/') ||
    reqPath.startsWith('/open/') ||
    reqPath === '/health' ||
    reqPath === '/catalog' ||
    reqPath === '/config' ||
    reqPath === '/plan' ||
    reqPath === '/promesa/hoy' ||
    reqPath === '/promesas' ||
    reqPath === '/integraciones/estado' ||
    reqPath === '/musica/letras' ||
    reqPath === '/musica/buscar-avanzado' ||
    reqPath === '/congregarse/mapa' ||
    reqPath === '/congregarse/clima' ||
    reqPath === '/radio/emisoras' ||
    reqPath === '/radio/now-playing' ||
    reqPath === '/biblia/contexto' ||
    reqPath === '/biblia-rapida' ||
    reqPath === '/imagenes/fondos' ||
    reqPath === '/traducir'
  );
}

function createOriginAndNetworkMiddleware({ getConfigValue, getClientIp }) {
  const defaultOrigins = [
    'https://pulsodefe.org',
    'https://www.pulsodefe.org',
    'capacitor://localhost',
    'https://localhost',
    'http://localhost',
    'http://127.0.0.1'
  ];

  return function originAndNetworkGuard(req, res, next) {
    const clientIp = normalizeIp(getClientIp(req));
    const blockedRaw = getConfigValue('blocked_ips', process.env.BLOCKED_IPS || '');
    const blockedSet = new Set(blockedRaw.split(',').map((s) => normalizeIp(s)).filter(Boolean));
    if (blockedSet.has(clientIp)) {
      return res.status(403).json({ ok: false, error: 'Acceso denegado por política de red.' });
    }

    if (req.path.startsWith('/admin')) {
      const adminIpsRaw = getConfigValue('admin_allowed_ips', process.env.ADMIN_ALLOWED_IPS || '');
      const adminIps = adminIpsRaw.split(',').map((s) => normalizeIp(s)).filter(Boolean);
      if (adminIps.length > 0 && !adminIps.includes(clientIp) && !isPrivateOrLocalIp(clientIp)) {
        return res.status(403).json({ ok: false, error: 'Acceso administrativo restringido por red/IP.' });
      }
    }

    const origin = String(req.get('origin') || '').trim();
    const isReadMethod = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
    const isOpen = isReadMethod && isOpenPublicReadPath(req.path);

    if (isOpen) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') return res.status(204).end();
      return next();
    }

    const extraOriginsRaw = getConfigValue('allowed_origins', process.env.ALLOWED_ORIGINS || '');
    const allowedOrigins = new Set([
      ...defaultOrigins,
      ...extraOriginsRaw.split(',').map((s) => s.trim()).filter(Boolean)
    ]);

    const originAllowed =
      !origin ||
      allowedOrigins.has(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
      /^https:\/\/([a-z0-9-]+\.)?pulsodefe\.org$/i.test(origin);

    if (origin && originAllowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-admin-token');
    }

    if (req.method === 'OPTIONS') {
      return originAllowed ? res.status(204).end() : res.status(403).json({ ok: false, error: 'Origen no permitido.' });
    }

    if (origin && !originAllowed && getConfigValue('strict_origin_check', process.env.STRICT_ORIGIN_CHECK || '0') === '1') {
      return res.status(403).json({ ok: false, error: 'Origen no autorizado.' });
    }

    return next();
  };
}

function registerPublicOpenRoutes({ apiRouter, db, getConfigValue, getDailyPromise, searchPromises, PLAN_7_DIAS, getTodayKeyCR, getClientIp }) {
  const prefixes = ['/public', '/open'];

  for (const prefix of prefixes) {
    apiRouter.get(`${prefix}/info`, (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({
        ok: true,
        name: getConfigValue('ministerio_nombre', 'Pulso de Fe'),
        site: 'https://pulsodefe.org',
        dateCR: getTodayKeyCR(),
        access: 'open-read-only',
        endpoints: [
          '/api/public/info',
          '/api/public/versiculo-hoy',
          '/api/public/promesas?q=',
          '/api/public/oraciones',
          '/api/public/testimonios',
          '/api/public/devocional',
          '/api/public/plan',
          '/api/public/network'
        ]
      });
    });

    apiRouter.get(`${prefix}/versiculo-hoy`, (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=300');
      const today = getTodayKeyCR();
      const promise = getDailyPromise(new Date(`${today}T12:00:00-06:00`));
      res.json({ ok: true, date: today, versiculo: promise });
    });

    apiRouter.get(`${prefix}/promesas`, (req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=120');
      const q = String(req.query.q || '').trim();
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const items = searchPromises(q).slice(0, limit);
      res.json({ ok: true, total: items.length, items });
    });

    apiRouter.get(`${prefix}/oraciones`, (req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=30');
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const items = db
        .prepare("SELECT id, nombre, ciudad, motivo, mensaje, amen_count, created_at FROM oraciones WHERE publica = 1 AND tipo = 'peticion' ORDER BY id DESC LIMIT ?")
        .all(limit);
      res.json({ ok: true, total: items.length, items });
    });

    apiRouter.get(`${prefix}/testimonios`, (req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=60');
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      const items = db
        .prepare('SELECT id, nombre, ciudad, titulo, mensaje, created_at FROM testimonios WHERE aprobado = 1 ORDER BY id DESC LIMIT ?')
        .all(limit);
      res.json({ ok: true, total: items.length, items });
    });

    apiRouter.get(`${prefix}/devocional`, (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=120');
      let daily = null;
      try {
        const raw = getConfigValue('daily_agent_json', '');
        if (raw) daily = JSON.parse(raw);
      } catch (_) {}
      res.json({ ok: true, date: getTodayKeyCR(), devocional: daily });
    });

    apiRouter.get(`${prefix}/plan`, (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({ ok: true, dias: PLAN_7_DIAS });
    });

    apiRouter.get(`${prefix}/network`, (req, res) => {
      const clientIp = normalizeIp(getClientIp(req));
      const origin = String(req.get('origin') || '').trim() || null;
      res.json({
        ok: true,
        origin,
        isPrivateNetwork: isPrivateOrLocalIp(clientIp),
        corsPublicRead: '*',
        trustedOriginPattern: 'https://*.pulsodefe.org'
      });
    });

    apiRouter.get(`${prefix}/stats`, (_req, res) => {
      res.setHeader('Cache-Control', 'public, max-age=60');
      const oracionesPublicas = db.prepare("SELECT COUNT(*) AS c FROM oraciones WHERE publica = 1 AND tipo = 'peticion'").get().c;
      const testimoniosAprobados = db.prepare('SELECT COUNT(*) AS c FROM testimonios WHERE aprobado = 1').get().c;
      const totalOraciones = db.prepare('SELECT COUNT(*) AS c FROM oraciones').get().c;
      res.json({
        ok: true,
        dateCR: getTodayKeyCR(),
        oracionesPublicas,
        testimoniosAprobados,
        totalOraciones
      });
    });
  }
}

module.exports = {
  createExternalApiHelpers,
  registerExternalApiRoutes,
  createOriginAndNetworkMiddleware,
  registerPublicOpenRoutes
};
