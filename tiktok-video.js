const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

const BG_IMAGES = [
  'hero-pulsodefe.jpg',
  'libertad-amanecer.jpg',
  'paz-aguas.jpg',
  'senda-proposito.jpg',
  'biblia-pulsodefe.jpg',
  'hero-esperanza.jpg'
];

const VIDEO_STYLES = ['editorial', 'cinematografico', 'impacto', 'minimal'];
const EDGE_TTS_BIN = '/usr/local/bin/edge-tts';
const EDGE_TTS_VOICE = process.env.EDGE_TTS_VOICE || 'es-CR-JuanNeural';

function cleanScriptForTts(raw) {
  return String(raw || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1400);
}

function splitTtsChunks(text, maxLen = 175) {
  const words = text.split(' ');
  const chunks = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxLen) {
      if (cur) chunks.push(cur.trim());
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) chunks.push(cur.trim());
  return chunks.filter(Boolean);
}

async function synthesizeVoiceMp3(text, outPath, options = {}) {
  const clean = cleanScriptForTts(text);
  if (!clean) throw new Error('Guion vacío para voz.');

  const elevenKey = String(options.elevenlabsApiKey || process.env.ELEVENLABS_API_KEY || '').trim();
  const elevenVoice = String(options.elevenlabsVoiceId || process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB').trim();
  if (elevenKey) {
    try {
      const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoice)}`, {
        method: 'POST',
        headers: {
          'xi-api-key': elevenKey,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          text: clean,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.45, similarity_boost: 0.78 }
        })
      });
      if (resp.ok) {
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length > 1024) {
          fs.writeFileSync(outPath, buf);
          return 'elevenlabs';
        }
      }
    } catch (err) {
      console.warn('TikTok ElevenLabs fallback:', err.message);
    }
  }

  try {
    await execFileAsync(EDGE_TTS_BIN, [
      '--voice', EDGE_TTS_VOICE,
      '--text', clean,
      '--write-media', outPath
    ], { timeout: 25000 });
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 512) {
      return 'edge-tts';
    }
  } catch (err) {
    console.warn('TikTok edge-tts fallback a Google TTS:', err.message);
  }

  const chunks = splitTtsChunks(clean);
  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=es&client=tw-ob`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
    buffers.push(Buffer.from(await resp.arrayBuffer()));
  }
  fs.writeFileSync(outPath, Buffer.concat(buffers));
  return 'google-tts';
}

async function getAudioDurationSec(mp3Path) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    mp3Path
  ]);
  const dur = Number(String(stdout || '').trim());
  return Number.isFinite(dur) && dur > 1 ? dur : 30;
}

function formatSrtTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function buildSrtContent(tiktok, durationSec, spokenText) {
  const words = cleanScriptForTts(spokenText).split(' ').filter(Boolean);
  const phrases = [];
  for (let i = 0; i < words.length; i += 4) {
    phrases.push(words.slice(i, i + 4).join(' '));
  }
  if (!phrases.length) {
    phrases.push(tiktok.tema || 'Pulso de Fe');
  }

  const step = durationSec / phrases.length;
  return phrases.map((text, idx) => {
    const start = formatSrtTime(idx * step);
    const end = formatSrtTime(Math.min(durationSec, (idx + 1) * step - 0.05));
    return `${idx + 1}\n${start} --> ${end}\n${text.trim()}\n`;
  }).join('\n');
}

function escapeDrawtext(txt) {
  return String(txt || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, '\u2019')
    .replace(/:/g, '\\:')
    .replace(/%/g, '\\%')
    .trim();
}

function pickBrollQueries(tiktok) {
  const raw = `${tiktok.tema || ''} ${tiktok.gancho || ''} ${tiktok.versiculo || ''}`.toLowerCase();
  const queries = [];
  if (/ansiedad|miedo|tormenta|paz|descans/.test(raw)) queries.push('calm ocean waves', 'sunrise clouds');
  if (/oraci[oó]n|orar|clamar|fe|dios/.test(raw)) queries.push('praying hands light', 'sunlight forest');
  if (/sanidad|dolor|enferm/.test(raw)) queries.push('warm sunlight sky', 'mountain sunrise');
  if (/familia|matrimonio|hogar/.test(raw)) queries.push('happy family sunset', 'holding hands light');
  if (!queries.length) queries.push('sunrise clouds', 'calm ocean waves', 'sunlight forest');
  if (queries.length < 3) queries.push('mountain sunrise', 'bible reading light');
  return queries.slice(0, 3);
}

async function fetchPexelsClips(queries, apiKey, tmpDir) {
  if (!apiKey) return [];
  const clips = [];
  const usedIds = new Set();

  for (let i = 0; i < queries.length; i++) {
    try {
      const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(queries[i])}&orientation=portrait&per_page=5&size=medium`;
      const resp = await fetch(url, {
        headers: { Authorization: apiKey },
        signal: AbortSignal.timeout(10000)
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const videos = Array.isArray(data?.videos) ? data.videos : [];
      const chosen = videos.find((v) => v && !usedIds.has(v.id) && Array.isArray(v.video_files) && v.video_files.length);
      if (!chosen) continue;
      usedIds.add(chosen.id);

      const fileObj = chosen.video_files
        .filter((f) => f && f.link && String(f.file_type || '').includes('mp4'))
        .sort((a, b) => Math.abs((a.width || 720) - 720) - Math.abs((b.width || 720) - 720))[0];
      if (!fileObj) continue;

      const vidResp = await fetch(fileObj.link, { signal: AbortSignal.timeout(20000) });
      if (!vidResp.ok) continue;
      const dest = path.join(tmpDir, `broll-${i}.mp4`);
      fs.writeFileSync(dest, Buffer.from(await vidResp.arrayBuffer()));
      if (fs.statSync(dest).size > 10000) clips.push(dest);
    } catch {}
  }
  return clips;
}

function buildOverlayFilters(style, escSrt, tiktok, durationSec) {
  const hookTitle = escapeDrawtext((tiktok.tema || 'Palabra de Hoy').slice(0, 34));
  const dur = Math.max(5, Number(durationSec) || 30).toFixed(2);
  const progressBar = `drawbox=x=0:y=h-10:w='iw*(t/${dur})':h=10:color=0xF59E0B@0.95:t=fill`;

  if (style === 'editorial') {
    return [
      'vignette=PI/5',
      'eq=brightness=-0.16:contrast=1.12:saturation=0.95',
      'drawbox=x=80:y=110:w=560:h=3:color=0xFBBF24@0.8:t=fill',
      `subtitles='${escSrt}':force_style='FontName=DejaVu Serif,FontSize=16,Bold=1,PrimaryColour=&H00F8FAFC,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=2,MarginV=135'`,
      `drawtext=font='DejaVu Serif':text='${hookTitle}':fontcolor=0xFFFFFF:fontsize=38:x=(w-text_w)/2:y=210:shadowcolor=0x000000@0.9:shadowx=2:shadowy=2:enable='between(t,0,3.6)'`,
      "drawtext=font='Inter':text='PULSO DE FE · SANTIAGO DELGADO':fontcolor=0xFBBF24:fontsize=18:x=(w-text_w)/2:y=78",
      "drawtext=font='Inter':text='pulsodefe.org':fontcolor=0xCBD5E1:fontsize=20:x=(w-text_w)/2:y=h-65",
      progressBar
    ].join(',');
  }

  if (style === 'cinematografico') {
    return [
      'vignette=PI/4',
      'eq=brightness=-0.12:contrast=1.15:saturation=1.18',
      'drawbox=x=0:y=0:w=720:h=105:color=0x000000@0.92:t=fill',
      'drawbox=x=0:y=1175:w=720:h=105:color=0x000000@0.92:t=fill',
      `subtitles='${escSrt}':force_style='FontName=Inter,FontSize=17,Bold=1,PrimaryColour=&H00FEF3C7,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=10,MarginV=45'`,
      "drawtext=font='Inter':text='PULSO DE FE':fontcolor=0xFBBF24:fontsize=24:x=(w-text_w)/2:y=42",
      "drawtext=font='Inter':text='pulsodefe.org':fontcolor=0xFDE68A:fontsize=20:x=(w-text_w)/2:y=h-65",
      progressBar
    ].join(',');
  }

  if (style === 'minimal') {
    return [
      'eq=brightness=0.18:contrast=0.92:saturation=0.72',
      'drawbox=x=0:y=0:w=720:h=1280:color=0x0F172A@0.35:t=fill',
      'drawbox=x=46:y=46:w=628:h=1188:color=0xF59E0B@0.45:t=2',
      `subtitles='${escSrt}':force_style='FontName=DejaVu Serif,FontSize=17,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=10,MarginV=55'`,
      `drawtext=font='DejaVu Serif':text='${hookTitle}':fontcolor=0xFDE68A:fontsize=34:x=(w-text_w)/2:y=190:shadowcolor=0x000000@0.85:shadowx=2:shadowy=2:enable='between(t,0,3.4)'`,
      "drawtext=font='Inter':text='PULSO DE FE':fontcolor=0xFBBF24:fontsize=24:x=(w-text_w)/2:y=88",
      "drawtext=font='Inter':text='pulsodefe.org':fontcolor=0xE2E8F0:fontsize=20:x=(w-text_w)/2:y=h-80",
      progressBar
    ].join(',');
  }

  return [
    'vignette=PI/5',
    'eq=brightness=-0.14:contrast=1.12:saturation=1.12',
    `subtitles='${escSrt}':force_style='FontName=Inter,FontSize=18,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,Alignment=10,MarginV=55'`,
    "drawtext=font='Inter':text='¡ESCUCHA ESTO!':fontcolor=0xFACC15:fontsize=54:x=(w-text_w)/2:y=215:shadowcolor=0x000000@0.95:shadowx=3:shadowy=3:enable='between(t,0,3.0)'",
    "drawtext=font='Inter':text='PULSO DE FE':fontcolor=0xFBBF24:fontsize=28:x=(w-text_w)/2:y=74:shadowcolor=0x000000@0.85:shadowx=2:shadowy=2",
    "drawtext=font='Inter':text='pulsodefe.org':fontcolor=0xF8FAFC:fontsize=20:x=(w-text_w)/2:y=h-75",
    progressBar
  ].join(',');
}

function findAmbientMusic(baseDir) {
  const tracksDir = path.join(baseDir, 'data', 'radio-tracks');
  const preferred = path.join(tracksDir, '01-Paz-Instrumental-Pulso-de-Fe.mp3');
  if (fs.existsSync(preferred)) return preferred;
  if (fs.existsSync(tracksDir)) {
    const first = fs.readdirSync(tracksDir).find((f) => /\.mp3$/i.test(f));
    if (first) return path.join(tracksDir, first);
  }
  return null;
}

async function fetchYtDlpBrollClips(queries, cacheDir) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const existing = fs.readdirSync(cacheDir)
    .filter((f) => f.endsWith('.mp4') && !f.startsWith('.'))
    .map((f) => path.join(cacheDir, f))
    .filter((p) => { try { return fs.statSync(p).size > 20000; } catch { return false; } });

  const slug = (q) => String(q || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
  const selected = [];

  for (const q of queries) {
    if (selected.length >= 3) break;
    const key = slug(q);
    const hit = existing.find((p) => path.basename(p).startsWith(key) && !selected.includes(p));
    if (hit) {
      selected.push(hit);
      continue;
    }
    const outTpl = path.join(cacheDir, `${key}-%(id)s.%(ext)s`);
    try {
      await execFileAsync('/usr/local/bin/yt-dlp', [
        '--no-playlist',
        '--match-filter', 'duration <= 90',
        '-f', 'bv*[height<=1280][vcodec^=avc1][ext=mp4]/bv*[height<=1280][ext=mp4]/b[ext=mp4]',
        '--max-filesize', '18M',
        '-o', outTpl,
        `ytsearch1:${q} aesthetic vertical no copyright`
      ], { timeout: 30000 });
      const fresh = fs.readdirSync(cacheDir)
        .filter((f) => f.startsWith(`${key}-`) && f.endsWith('.mp4'))
        .map((f) => path.join(cacheDir, f))
        .find((p) => !selected.includes(p) && fs.statSync(p).size > 20000);
      if (fresh) selected.push(fresh);
    } catch (err) {
      console.warn(`B-roll yt-dlp (${q}):`, err.message);
    }
  }

  for (const p of existing) {
    if (selected.length >= 3) break;
    if (!selected.includes(p)) selected.push(p);
  }

  // Mantener máximo 15 clips en caché para no llenar disco
  try {
    const all = fs.readdirSync(cacheDir)
      .filter((f) => f.endsWith('.mp4'))
      .map((f) => ({ p: path.join(cacheDir, f), m: fs.statSync(path.join(cacheDir, f)).mtimeMs }))
      .sort((a, b) => b.m - a.m);
    for (const old of all.slice(15)) {
      if (!selected.includes(old.p)) { try { fs.unlinkSync(old.p); } catch {} }
    }
  } catch {}

  return selected.slice(0, 3);
}

async function buildTikTokVideo(tiktok, baseDir, options = {}) {
  const dataDir = path.join(baseDir, 'data');
  const imgDir = path.join(baseDir, 'img');
  const tmpDir = path.join(dataDir, 'broll-tmp');
  const cacheDir = path.join(dataDir, 'broll-cache');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const mp3Path = path.join(dataDir, 'tiktok-voice-tmp.mp3');
  const srtPath = path.join(dataDir, 'tiktok-subs-tmp.srt');
  const outPath = path.join(dataDir, 'tiktok-hoy.mp4');

  const spokenText = [tiktok.gancho, tiktok.guion].filter(Boolean).join('. ');
  const voiceEngine = await synthesizeVoiceMp3(spokenText, mp3Path, options);
  const duration = await getAudioDurationSec(mp3Path);

  fs.writeFileSync(srtPath, buildSrtContent(tiktok, duration, spokenText), 'utf8');

  const dayIdx = Number(String(tiktok.date || '').replace(/\D/g, '').slice(-2)) || 0;
  const escSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  const reqStyle = String(options.estilo || 'auto').toLowerCase();
  const style = VIDEO_STYLES.includes(reqStyle)
    ? reqStyle
    : VIDEO_STYLES[dayIdx % VIDEO_STYLES.length];

  const queries = pickBrollQueries(tiktok);
  const pexelsKey = String(options.pexelsApiKey || process.env.PEXELS_API_KEY || '').trim();
  const pexelsClips = await fetchPexelsClips(queries, pexelsKey, tmpDir);
  let brollClips = pexelsClips;
  let brollSource = pexelsClips.length ? `pexels(${pexelsClips.length})` : '';

  if (!brollClips.length) {
    brollClips = await fetchYtDlpBrollClips(queries, cacheDir);
    brollSource = brollClips.length ? `yt-dlp(${brollClips.length})` : 'local-studio';
  }

  const overlay = buildOverlayFilters(style, escSrt, tiktok, duration);
  const bgMusic = findAmbientMusic(baseDir);

  const inputs = [];
  const filterParts = [];
  let videoLabel = '';

  if (brollClips.length >= 2) {
    const segDur = Math.max(4, (duration + 1.5) / brollClips.length);
    brollClips.forEach((clip, idx) => {
      inputs.push('-stream_loop', '-1', '-t', segDur.toFixed(2), '-i', clip);
      filterParts.push(`[${idx}:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24,setsar=1[v${idx}]`);
    });
    let prev = 'v0';
    let offset = segDur - 0.6;
    for (let i = 1; i < brollClips.length; i++) {
      const outLbl = i === brollClips.length - 1 ? 'vbase' : `vx${i}`;
      filterParts.push(`[${prev}][v${i}]xfade=transition=fade:duration=0.6:offset=${offset.toFixed(2)}[${outLbl}]`);
      prev = outLbl;
      offset += segDur - 0.6;
    }
    filterParts.push(`[vbase]${overlay}[vout]`);
    videoLabel = '[vout]';
  } else {
    const studioMp4 = path.join(baseDir, 'public', 'fondo-estudio.mp4');
    if (brollClips.length === 1) {
      inputs.push('-stream_loop', '-1', '-i', brollClips[0]);
      filterParts.push(`[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24,setsar=1,${overlay}[vout]`);
      videoLabel = '[vout]';
    } else if (fs.existsSync(studioMp4)) {
      inputs.push('-stream_loop', '-1', '-i', studioMp4);
      filterParts.push(`[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=24,setsar=1,${overlay}[vout]`);
      videoLabel = '[vout]';
    } else {
      const bgPath = path.join(imgDir, BG_IMAGES[dayIdx % BG_IMAGES.length]);
      inputs.push('-loop', '1', '-i', bgPath);
      filterParts.push(`[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=15,setsar=1,${overlay}[vout]`);
      videoLabel = '[vout]';
    }
  }

  const voiceIdx = brollClips.length >= 2 ? brollClips.length : 1;
  inputs.push('-i', mp3Path);

  let audioLabel = `${voiceIdx}:a`;
  if (bgMusic) {
    const musicIdx = voiceIdx + 1;
    inputs.push('-stream_loop', '-1', '-i', bgMusic);
    filterParts.push(
      `[${musicIdx}:a]volume=0.14,afade=t=in:st=0:d=1.5,afade=t=out:st=${Math.max(0, duration - 2).toFixed(2)}:d=2[bg]`,
      `[${voiceIdx}:a]acompressor=threshold=-16dB:ratio=3:attack=15:release=200[vox]`,
      `[vox][bg]amix=inputs=2:duration=first:dropout_transition=2[aout]`
    );
    audioLabel = '[aout]';
  }

  await execFileAsync('ffmpeg', [
    '-y',
    '-threads', '2',
    ...inputs,
    '-filter_complex', filterParts.join(';'),
    '-map', videoLabel,
    '-map', audioLabel,
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-t', duration.toFixed(2),
    '-movflags', '+faststart',
    outPath
  ], { timeout: 150000 });

  try { fs.unlinkSync(mp3Path); } catch {}
  try { fs.unlinkSync(srtPath); } catch {}
  for (const c of pexelsClips) {
    try { fs.unlinkSync(c); } catch {}
  }

  return { outPath, duration: Math.round(duration), style, brollSource, voiceEngine };
}

module.exports = { buildTikTokVideo, VIDEO_STYLES };
