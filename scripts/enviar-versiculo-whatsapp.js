#!/usr/bin/env node
/**
 * Envía el Versículo del Día de Pulso de Fe a los grupos/contactos configurados en WhatsApp (AuraFlow Wabot).
 * Uso:
 *   node scripts/enviar-versiculo-whatsapp.js --dry-run
 *   node scripts/enviar-versiculo-whatsapp.js
 */
const fs = require('fs');
const path = require('path');

const SITIO_URL = process.env.SITIO_URL || 'http://127.0.0.1:3020';
const WABOT_URL = process.env.WABOT_URL || 'http://127.0.0.1:8001';
const CONFIG_PATH = path.join(__dirname, '..', 'data', 'whatsapp-grupos.json');
const DRY_RUN = process.argv.includes('--dry-run');

function normalizeIndividualTargets(list) {
  const unique = new Set();
  for (const item of list || []) {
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

function loadJids() {
  const fromEnv = String(process.env.WHATSAPP_JIDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (fromEnv.length) return normalizeIndividualTargets(fromEnv);

  if (!fs.existsSync(CONFIG_PATH)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return Array.isArray(data.jids) ? normalizeIndividualTargets(data.jids) : [];
  } catch {
    return [];
  }
}

async function main() {
  const resp = await fetch(`${SITIO_URL}/api/daily-agent`);
  if (!resp.ok) throw new Error(`Error consultando /api/daily-agent: HTTP ${resp.status}`);
  const data = await resp.json();
  const daily = data.daily;
  const cita = String(daily?.cita || '').trim();
  const texto = String(daily?.versiculo || '').trim();
  if (!data.ok || !texto || !cita) throw new Error('La API diaria no devolvió un versículo y una cita válidos.');

  const mensaje = [
    '📖 *Versículo del Día — Pulso de Fe*',
    '',
    `_"${texto}"_`,
    `— *${cita}* (RV1960)`,
    '',
    '🙏 Lee la Biblia y pide oración en: https://pulsodefe.org'
  ].join('\n');

  const jids = loadJids();
  if (DRY_RUN) {
    console.log('--- DRY RUN ---');
    console.log(mensaje);
    console.log('Destinos configurados:', jids.length ? jids : '(ninguno aún en data/whatsapp-grupos.json)');
    return;
  }

  if (!jids.length) {
    console.log('No hay JIDs configurados en data/whatsapp-grupos.json ni WHATSAPP_JIDS.');
    return;
  }

  for (const jid of jids) {
    const r = await fetch(`${WABOT_URL}/api/chat/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jid, text: mensaje }),
      signal: AbortSignal.timeout(10000)
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error(`Error enviando a ${jid}: HTTP ${r.status}`, out.error || '');
    } else {
      console.log(`Enviado a ${jid}`);
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
