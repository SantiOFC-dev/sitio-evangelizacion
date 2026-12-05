const fs = require('fs');
const path = require('path');
const cron = require('node-cron');

// --- CONFIGURACIÓN ---
const WABOT_URL = process.env.WABOT_URL || 'http://127.0.0.1:8001';
const WABOT_SEND_PATH = process.env.WABOT_SEND_PATH || '/api/chat/send';
const SITE_API = process.env.SITE_API || 'http://127.0.0.1:3020/api/daily-agent';
const TARGETS_PATH = path.join(__dirname, 'data', 'whatsapp-grupos.json');

function obtenerDestinos() {
  if (!fs.existsSync(TARGETS_PATH)) return [];
  const data = JSON.parse(fs.readFileSync(TARGETS_PATH, 'utf8'));
  const rawList = Array.isArray(data.jids) ? data.jids : [];
  const unique = new Set();
  for (const item of rawList) {
    const trimmed = String(item || '').trim();
    if (!trimmed || trimmed.endsWith('@g.us') || trimmed.endsWith('@broadcast') || trimmed.includes('@newsletter')) continue;
    const digits = trimmed.replace(/@s\.whatsapp\.net$/i, '').replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 20) unique.add(`${digits}@s.whatsapp.net`);
  }
  return Array.from(unique);
}

async function obtenerVersiculoDelDia() {
  try {
    const res = await fetch(SITE_API);
    if (res.ok) {
      const data = await res.json();
      const daily = data.daily;
      const versiculo = String(daily?.versiculo || '').trim();
      const cita = String(daily?.cita || '').trim();
      if (data.ok && versiculo && cita) {
        return [
          '📖 *Versículo del Día – Pulso de Fe*',
          '',
          `_"${versiculo}"_`,
          `— *${cita}* (RV1960)`,
          '',
          '🙏 Lee la Biblia y pide oración en: https://pulsodefe.org',
        ].join('\n');
      }
    }
  } catch (err) {
    console.error('Error consultando API del versículo:', err.message);
  }

  throw new Error('La API diaria no devolvió un versículo y una cita válidos.');
}

async function enviarVersiculoDiario() {
  const jids = obtenerDestinos();
  if (!jids.length) {
    console.log('[WA-BOT] No hay números o grupos guardados en el archivo JSON.');
    return;
  }

  const text = await obtenerVersiculoDelDia();
  console.log(`[WA-BOT] Iniciando envío a ${jids.length} destino(s)...`);

  for (const jid of jids) {
    try {
      const res = await fetch(`${WABOT_URL}${WABOT_SEND_PATH}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jid, text }),
      });

      const respuesta = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${respuesta.slice(0, 180)}`);
      console.log(`[WA-BOT] -> destino enviado | HTTP ${res.status}`);
    } catch (err) {
      console.error(`[WA-BOT] Error enviando a ${jid}:`, err.message);
    }

    // Pausa de 4 segundos entre mensajes para evitar bloqueos
    await new Promise((r) => setTimeout(r, 4000));
  }

  console.log('[WA-BOT] Envío diario finalizado.');
}

// Si ejecutas "node wa-daily-bot.js --now" envía de inmediato para probar
if (process.argv.includes('--now')) {
  enviarVersiculoDiario().catch((err) => console.error('[WA-BOT] No se envió:', err.message));
} else {
  // Programado todos los días a las 7:00 AM hora de Costa Rica
  cron.schedule('0 7 * * *', () => {
    enviarVersiculoDiario().catch((err) => console.error('[WA-BOT] No se envió:', err.message));
  }, {
    timezone: 'America/Costa_Rica',
  });
  console.log('[WA-BOT] Activo y esperando las 7:00 AM (America/Costa_Rica)...');
}
