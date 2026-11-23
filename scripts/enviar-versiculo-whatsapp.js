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

function loadJids() {
  const fromEnv = String(process.env.WHATSAPP_JIDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (fromEnv.length) return fromEnv;

  if (!fs.existsSync(CONFIG_PATH)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return Array.isArray(data.jids) ? data.jids.map((s) => String(s).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

async function main() {
  const resp = await fetch(`${SITIO_URL}/api/promesa/hoy`);
  if (!resp.ok) throw new Error(`Error consultando /api/promesa/hoy: HTTP ${resp.status}`);
  const data = await resp.json();
  const p = data.promesa || data;
  const cita = p.cita || 'Palabra de Dios';
  const texto = p.rv || p.texto || '';

  const mensaje = [
    '📖 *Versículo del Día — Pulso de Fe*',
    '',
    `_"${texto}"_`,
    `— *${cita}* (RV1960)`,
    '',
    '🙏 Lee la Biblia y pide oración en: https://pulsodefe.auraflowtech.lat'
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
      body: JSON.stringify({ jid, text: mensaje })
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
