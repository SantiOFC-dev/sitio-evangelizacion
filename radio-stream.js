const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const EDGE_TTS_BIN = '/usr/local/bin/edge-tts';
const EDGE_TTS_VOICE = process.env.EDGE_TTS_VOICE || 'es-CR-JuanNeural';

function createRadioBroadcaster(baseDir) {
  const tracksDir = path.join(baseDir, 'data', 'radio-tracks');
  const jinglesDir = path.join(baseDir, 'data', 'radio-jingles');
  fs.mkdirSync(tracksDir, { recursive: true });
  fs.mkdirSync(jinglesDir, { recursive: true });

  const listeners = new Set();
  let currentTrack = { name: 'Alabanza Instrumental — Pulso de Fe', startedAt: new Date().toISOString() };
  let activeProc = null;
  let liveMicProc = null;
  let liveMicActive = false;
  let radioPaused = false;
  let running = false;

  function listTracks() {
    if (!fs.existsSync(tracksDir)) return [];
    return fs
      .readdirSync(tracksDir)
      .filter((f) => /\.(mp3|m4a|ogg|wav)$/i.test(f) && !f.startsWith('.'))
      .sort()
      .map((filename) => {
        const full = path.join(tracksDir, filename);
        const stat = fs.statSync(full);
        return {
          filename,
          title: filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(),
          sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2))
        };
      });
  }

  function ensureDefaultAmbientTrack() {
    const existing = listTracks();
    if (existing.length > 0) return Promise.resolve();
    const defaultPath = path.join(tracksDir, '01-Paz-Instrumental-Pulso-de-Fe.mp3');
    if (fs.existsSync(defaultPath)) return Promise.resolve();

    return new Promise((resolve) => {
      // Genera una pista instrumental ambiental suave (acorde cálido) como respaldo inicial
      const proc = spawn('ffmpeg', [
        '-y',
        '-f', 'lavfi', '-i', 'sine=frequency=196:duration=45',
        '-f', 'lavfi', '-i', 'sine=frequency=246.94:duration=45',
        '-f', 'lavfi', '-i', 'sine=frequency=293.66:duration=45',
        '-filter_complex', 'amix=inputs=3:duration=longest,volume=0.14,afade=t=in:st=0:d=3,afade=t=out:st=42:d=3',
        '-c:a', 'libmp3lame', '-b:a', '128k',
        defaultPath
      ], { stdio: 'ignore' });
      proc.on('close', () => resolve());
      proc.on('error', () => resolve());
    });
  }

  function broadcastChunk(chunk) {
    for (const res of listeners) {
      if (res.writableEnded || res.destroyed) {
        listeners.delete(res);
        continue;
      }
      try {
        res.write(chunk);
      } catch {
        listeners.delete(res);
      }
    }
  }

  function playTrack(track) {
    return new Promise((resolve) => {
      const filePath = path.join(tracksDir, track.filename);
      if (!fs.existsSync(filePath)) return resolve();

      currentTrack = {
        filename: track.filename,
        name: track.title,
        startedAt: new Date().toISOString()
      };

      const proc = spawn('ffmpeg', [
        '-re',
        '-i', filePath,
        '-vn',
        '-af', 'afade=t=in:st=0:d=2,acompressor=threshold=-16dB:ratio=3:attack=20:release=250',
        '-ar', '44100',
        '-ac', '2',
        '-c:a', 'libmp3lame',
        '-b:a', '128k',
        '-f', 'mp3',
        'pipe:1'
      ], { stdio: ['ignore', 'pipe', 'ignore'] });

      activeProc = proc;
      proc.stdout.on('data', (chunk) => broadcastChunk(chunk));
      proc.on('close', () => {
        if (activeProc === proc) activeProc = null;
        resolve();
      });
      proc.on('error', () => {
        if (activeProc === proc) activeProc = null;
        resolve();
      });
    });
  }

  const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
  const lastPlayedAt = new Map();

  function pickNextTrack(tracks) {
    if (!tracks.length) return null;
    const now = Date.now();
    // Prioriza canciones reales (no la pista ambiental de respaldo si hay música real)
    const realTracks = tracks.length > 1
      ? tracks.filter((t) => t.filename !== '01-Paz-Instrumental-Pulso-de-Fe.mp3')
      : tracks;
    const notRecent = realTracks.filter((t) => {
      const prev = lastPlayedAt.get(t.filename) || 0;
      return (now - prev) >= TWELVE_HOURS_MS;
    });
    if (notRecent.length > 0) {
      return notRecent[Math.floor(Math.random() * notRecent.length)];
    }
    // Si aún no hay suficientes para 12h, toma la que lleva más tiempo sin sonar
    return [...realTracks].sort((a, b) => (lastPlayedAt.get(a.filename) || 0) - (lastPlayedAt.get(b.filename) || 0))[0];
  }

  async function ensureRadioJingles() {
    const scripts = [
      ['jingle-01.mp3', 'Estás escuchando Radio Pulso de Fe veinticuatro siete. Llevando esperanza, oración y la Palabra de Dios a tu hogar. Visita pulsodefe punto org.'],
      ['jingle-02.mp3', 'Radio Pulso de Fe, contigo cada hora del día. Si necesitas oración, entra a pulsodefe punto org y nuestro equipo orará por ti.'],
      ['jingle-03.mp3', 'Seguimos con más alabanza y adoración en vivo por Radio Pulso de Fe. Hay un propósito para ti en Cristo Jesús.']
    ];
    for (const [file, text] of scripts) {
      const dest = path.join(jinglesDir, file);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 512) continue;
      try {
        await execFileAsync(EDGE_TTS_BIN, [
          '--voice', EDGE_TTS_VOICE,
          '--text', text,
          '--write-media', dest
        ], { timeout: 20000 });
        if (fs.existsSync(dest) && fs.statSync(dest).size > 512) continue;
      } catch {}
      try {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=es&client=tw-ob`;
        const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
        if (r.ok) {
          fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
        }
      } catch {}
    }
  }

  function playJingleFile(filePath) {
    return new Promise((resolve) => {
      if (!fs.existsSync(filePath)) return resolve();
      const proc = spawn('ffmpeg', [
        '-re', '-i', filePath, '-vn', '-ar', '44100', '-ac', '2',
        '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1'
      ], { stdio: ['ignore', 'pipe', 'ignore'] });
      activeProc = proc;
      proc.stdout.on('data', (chunk) => broadcastChunk(chunk));
      proc.on('close', () => { if (activeProc === proc) activeProc = null; resolve(); });
      proc.on('error', () => { if (activeProc === proc) activeProc = null; resolve(); });
    });
  }

  async function loopForever() {
    if (running) return;
    running = true;
    await ensureDefaultAmbientTrack();
    ensureRadioJingles().catch((err) => console.warn('Radio jingles init:', err.message));
    let tracksSinceJingle = 0;
    let jingleIdx = 0;
    while (running) {
      if (liveMicActive || radioPaused || listeners.size === 0) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      if (tracksSinceJingle >= 4) {
        const jingles = fs.existsSync(jinglesDir)
          ? fs.readdirSync(jinglesDir).filter((f) => f.endsWith('.mp3')).sort()
          : [];
        if (jingles.length > 0) {
          const jFile = jingles[jingleIdx % jingles.length];
          jingleIdx += 1;
          tracksSinceJingle = 0;
          currentTrack = { filename: jFile, name: '📻 Cuña — Radio Pulso de Fe 24/7', startedAt: new Date().toISOString() };
          await playJingleFile(path.join(jinglesDir, jFile));
          continue;
        }
      }
      const tracks = listTracks();
      if (!tracks.length) {
        await ensureDefaultAmbientTrack();
        await new Promise((r) => setTimeout(r, 1000));
        continue;
      }
      const track = pickNextTrack(tracks);
      if (!track) continue;
      lastPlayedAt.set(track.filename, Date.now());
      tracksSinceJingle += 1;
      await playTrack(track);
    }
  }

  function startLiveMic(title = '🎙️ EN VIVO — Mensaje Pastoral') {
    stopLiveMic();
    liveMicActive = true;
    skipCurrent();
    currentTrack = {
      filename: 'LIVE_MIC',
      name: String(title || '🎙️ EN VIVO — Mensaje Pastoral').trim().slice(0, 90),
      startedAt: new Date().toISOString()
    };
    const proc = spawn('ffmpeg', [
      '-fflags', '+nobuffer+flush_packets',
      '-flags', 'low_delay',
      '-probesize', '32',
      '-analyzeduration', '0',
      '-i', 'pipe:0',
      '-vn',
      '-ar', '44100',
      '-ac', '2',
      '-c:a', 'libmp3lame',
      '-b:a', '96k',
      '-write_xing', '0',
      '-flush_packets', '1',
      '-f', 'mp3',
      'pipe:1'
    ], { stdio: ['pipe', 'pipe', 'ignore'] });

    liveMicProc = proc;
    proc.stdout.on('data', (chunk) => broadcastChunk(chunk));
    proc.on('close', () => {
      if (liveMicProc === proc) {
        liveMicProc = null;
        liveMicActive = false;
      }
    });
    proc.on('error', () => {
      if (liveMicProc === proc) {
        liveMicProc = null;
        liveMicActive = false;
      }
    });
  }

  function feedLiveMicChunk(buf) {
    if (!liveMicActive || !liveMicProc || liveMicProc.killed || !liveMicProc.stdin || !liveMicProc.stdin.writable) return;
    try {
      liveMicProc.stdin.write(buf);
    } catch {}
  }

  function stopLiveMic() {
    liveMicActive = false;
    if (liveMicProc) {
      try { liveMicProc.stdin.end(); } catch {}
      const ref = liveMicProc;
      setTimeout(() => {
        try { if (!ref.killed) ref.kill('SIGTERM'); } catch {}
      }, 400);
      liveMicProc = null;
    }
  }

  function start() {
    loopForever().catch((err) => console.warn('Radio loop error:', err.message));
    try {
      fs.watch(tracksDir, (_eventType, filename) => {
        if (!filename || !/\.(mp3|m4a|ogg|wav)$/i.test(filename) || filename.startsWith('.')) return;
        // Si estaba sonando la pista ambiental de respaldo y agregaron música real, cambia de inmediato
        if (currentTrack && currentTrack.filename === '01-Paz-Instrumental-Pulso-de-Fe.mp3') {
          setTimeout(() => skipCurrent(), 600);
        }
      });
    } catch (_) {}
  }

  function skipCurrent() {
    if (activeProc) {
      try { activeProc.kill('SIGTERM'); } catch {}
    }
  }

  function handleStream(req, res) {
    res.writeHead(200, {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*',
      'icy-name': 'Radio Pulso de Fe 24/7'
    });
    listeners.add(res);
    req.on('close', () => {
      listeners.delete(res);
    });
  }

  function togglePause(forceState) {
    radioPaused = typeof forceState === 'boolean' ? forceState : !radioPaused;
    if (radioPaused) {
      skipCurrent();
      currentTrack = { filename: 'PAUSED', name: '⏸️ Radio en Pausa', startedAt: new Date().toISOString() };
    }
    return radioPaused;
  }

  function playJingleNow(idx = 0) {
    const jingles = fs.existsSync(jinglesDir)
      ? fs.readdirSync(jinglesDir).filter((f) => f.endsWith('.mp3')).sort()
      : [];
    if (!jingles.length) return false;
    const jFile = jingles[Math.abs(Number(idx) || 0) % jingles.length];
    radioPaused = false;
    skipCurrent();
    currentTrack = { filename: jFile, name: '📻 Cuña — Radio Pulso de Fe 24/7', startedAt: new Date().toISOString() };
    playJingleFile(path.join(jinglesDir, jFile)).catch(() => {});
    return true;
  }

  function getStatus() {
    return {
      ok: true,
      live: !radioPaused,
      paused: radioPaused,
      liveMic: liveMicActive,
      station: 'Radio Pulso de Fe 24/7',
      currentTrack,
      listeners: listeners.size,
      playlist: listTracks()
    };
  }

  return {
    tracksDir,
    start,
    skipCurrent,
    togglePause,
    playJingleNow,
    startLiveMic,
    feedLiveMicChunk,
    stopLiveMic,
    isLiveMicActive: () => liveMicActive,
    handleStream,
    getStatus,
    listTracks
  };
}

module.exports = { createRadioBroadcaster };
