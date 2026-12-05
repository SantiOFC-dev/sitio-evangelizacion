/* Pulso de Fe — Studio Engine 3-en-1 (OBS 33 + WorshipTools + Reuna)
 * Composición de capas 1920x1080 @ 30 FPS, Web Audio Mixer, MediaRecorder,
 * Proyector sincronizado (BroadcastChannel + live-sync.js) y Streaming RTMP.
 */
(function (root) {
  'use strict';

  const WIDTH = 1920;
  const HEIGHT = 1080;
  const FPS = 30;

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '#00ff00');
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 255, 0];
  }

  class AudioMixer {
    constructor() {
      this.ctx = null;
      this.dest = null;
      this.channels = {
        mic: { gain: null, analyser: null, source: null, stream: null, volume: 1.0, muted: false, level: 0, active: false },
        bgm: { gain: null, analyser: null, source: null, element: null, volume: 0.7, muted: false, level: 0, active: false }
      };
      this._buf = new Uint8Array(128);
    }

    ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this.dest = this.ctx.createMediaStreamDestination();
        for (const key of Object.keys(this.channels)) {
          const ch = this.channels[key];
          ch.gain = this.ctx.createGain();
          ch.gain.gain.value = ch.muted ? 0 : ch.volume;
          ch.analyser = this.ctx.createAnalyser();
          ch.analyser.fftSize = 256;
          ch.gain.connect(ch.analyser);
          ch.analyser.connect(this.dest);
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    async enableMic() {
      const ctx = this.ensureContext();
      if (this.channels.mic.stream) return true;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
      const src = ctx.createMediaStreamSource(stream);
      src.connect(this.channels.mic.gain);
      this.channels.mic.source = src;
      this.channels.mic.stream = stream;
      this.channels.mic.active = true;
      return true;
    }

    disableMic() {
      const ch = this.channels.mic;
      if (ch.source) { try { ch.source.disconnect(); } catch {} ch.source = null; }
      if (ch.stream) { ch.stream.getTracks().forEach((t) => t.stop()); ch.stream = null; }
      ch.active = false;
      ch.level = 0;
    }

    attachBgmElement(mediaEl) {
      if (!mediaEl) return;
      const ctx = this.ensureContext();
      const ch = this.channels.bgm;
      if (ch.element === mediaEl && ch.source) return;
      if (ch.source) { try { ch.source.disconnect(); } catch {} }
      try {
        const src = ctx.createMediaElementSource(mediaEl);
        src.connect(ch.gain);
        // También monitorear en altavoces locales si no está silenciado
        ch.gain.connect(ctx.destination);
        ch.source = src;
        ch.element = mediaEl;
        ch.active = true;
      } catch (_) {
        // Elemento ya conectado previamente
      }
    }

    setVolume(name, val) {
      const ch = this.channels[name];
      if (!ch) return;
      ch.volume = Math.max(0, Math.min(1.5, Number(val)));
      if (ch.gain && this.ctx) {
        ch.gain.gain.setTargetAtTime(ch.muted ? 0 : ch.volume, this.ctx.currentTime, 0.02);
      }
    }

    setMuted(name, muted) {
      const ch = this.channels[name];
      if (!ch) return;
      ch.muted = Boolean(muted);
      if (ch.gain && this.ctx) {
        ch.gain.gain.setTargetAtTime(ch.muted ? 0 : ch.volume, this.ctx.currentTime, 0.02);
      }
    }

    sampleLevels() {
      for (const key of Object.keys(this.channels)) {
        const ch = this.channels[key];
        if (!ch.analyser || !ch.active || ch.muted) {
          ch.level = Math.max(0, ch.level * 0.75);
          continue;
        }
        ch.analyser.getByteTimeDomainData(this._buf);
        let peak = 0;
        for (let i = 0; i < this._buf.length; i++) {
          const v = Math.abs(this._buf[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        ch.level = Math.min(100, Math.round(peak * 140));
      }
      return {
        mic: this.channels.mic.level,
        bgm: this.channels.bgm.level
      };
    }

    getMixedStream() {
      this.ensureContext();
      return this.dest ? this.dest.stream : null;
    }
  }

  class StudioEngine {
    constructor(opts = {}) {
      this.previewCanvas = opts.previewCanvas || null;
      this.programCanvas = opts.programCanvas || null;
      this.previewCtx = this.previewCanvas ? this.previewCanvas.getContext('2d') : null;
      this.programCtx = this.programCanvas ? this.programCanvas.getContext('2d') : null;

      // Offscreen buffers para transiciones y chroma key
      this._snapCanvas = document.createElement('canvas');
      this._snapCanvas.width = WIDTH;
      this._snapCanvas.height = HEIGHT;
      this._snapCtx = this._snapCanvas.getContext('2d');

      this._chromaCanvas = document.createElement('canvas');
      this._chromaCanvas.width = 640;
      this._chromaCanvas.height = 360;
      this._chromaCtx = this._chromaCanvas.getContext('2d', { willReadFrequently: true });

      this.mixer = new AudioMixer();
      this.sources = [];
      this.mediaElements = new Map(); // sourceId -> { el, stream, type }
      this.imageCache = new Map();    // url -> HTMLImageElement

      this.state = opts.initialState || null;
      this.transition = { active: false, type: 'fade', duration: 400, start: 0 };
      this.recorder = null;
      this.recordedChunks = [];
      this.rtmpWs = null;
      this.rtmpRecorder = null;
      this.isStreaming = false;
      this.isRecording = false;
      this._raf = null;
      this._lastFrameTime = 0;
      this._onStatus = opts.onStatus || (() => {});
      this._onLevels = opts.onLevels || (() => {});

      // Preload logo image
      this.loadImage('/img/icon-pulsodefe.jpg');
      this.loadImage('/poster-estudio.jpg');
    }

    setState(state) {
      this.state = state;
      if (state && Array.isArray(state.sources)) {
        this.sources = state.sources;
      }
    }

    loadImage(src) {
      if (!src) return null;
      if (this.imageCache.has(src)) return this.imageCache.get(src);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = src;
      this.imageCache.set(src, img);
      return img;
    }

    async activateSource(source) {
      if (!source) return;
      const existing = this.mediaElements.get(source.id);
      if (source.type === 'camera') {
        if (existing && existing.stream) return existing;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        const vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.srcObject = stream;
        await vid.play().catch(() => {});
        const entry = { el: vid, stream, type: 'camera' };
        this.mediaElements.set(source.id, entry);
        return entry;
      }
      if (source.type === 'screen') {
        if (existing && existing.stream) return existing;
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        const vid = document.createElement('video');
        vid.muted = true;
        vid.playsInline = true;
        vid.srcObject = stream;
        stream.getVideoTracks()[0].addEventListener('ended', () => {
          this.deactivateSource(source.id);
          source.visible = false;
          this._onStatus({ type: 'source-ended', id: source.id });
        });
        await vid.play().catch(() => {});
        const entry = { el: vid, stream, type: 'screen' };
        this.mediaElements.set(source.id, entry);
        return entry;
      }
      if (source.type === 'video') {
        if (existing && existing.el && existing.src === source.src) {
          existing.el.play().catch(() => {});
          return existing;
        }
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.loop = true;
        vid.muted = true;
        vid.playsInline = true;
        vid.src = source.src || '/fondo-estudio.mp4';
        await vid.play().catch(() => {});
        const entry = { el: vid, src: vid.src, type: 'video' };
        this.mediaElements.set(source.id, entry);
        return entry;
      }
      if (source.type === 'image') {
        const img = this.loadImage(source.src || '/img/icon-pulsodefe.jpg');
        const entry = { el: img, type: 'image' };
        this.mediaElements.set(source.id, entry);
        return entry;
      }
      return null;
    }

    deactivateSource(id) {
      const entry = this.mediaElements.get(id);
      if (!entry) return;
      if (entry.stream) {
        entry.stream.getTracks().forEach((t) => t.stop());
      }
      if (entry.el && entry.el.pause) {
        try { entry.el.pause(); } catch {}
      }
      this.mediaElements.delete(id);
    }

    triggerTransition(type, durationMs) {
      if (!this.programCanvas) return;
      if (type === 'cut' || durationMs <= 0) {
        this.transition.active = false;
        return;
      }
      // Captura el frame actual de Program antes de cambiar
      this._snapCtx.clearRect(0, 0, WIDTH, HEIGHT);
      this._snapCtx.drawImage(this.programCanvas, 0, 0, WIDTH, HEIGHT);
      this.transition = {
        active: true,
        type: 'fade',
        duration: Math.max(50, Number(durationMs) || 400),
        start: performance.now()
      };
    }

    start() {
      if (this._raf) return;
      const interval = 1000 / FPS;
      const tick = (now) => {
        this._raf = requestAnimationFrame(tick);
        if (now - this._lastFrameTime < interval - 2) return;
        this._lastFrameTime = now;
        this.renderFrame(now);
        this._onLevels(this.mixer.sampleLevels());
      };
      this._raf = requestAnimationFrame(tick);
    }

    stop() {
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = null;
      }
    }

    _drawBackground(ctx, settings) {
      const bg = settings.background || 'gradient';
      if (settings.obs && settings.chroma) {
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        return;
      }
      if (bg === 'gradient') {
        const g = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
        g.addColorStop(0, '#09101d');
        g.addColorStop(0.5, '#1f3047');
        g.addColorStop(1, '#4b3614');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      } else if (/\.(mp4|webm|ogg)(\?|$)/i.test(bg)) {
        // Busca si hay video de fondo cargado o usa poster
        let vidEntry = null;
        for (const entry of this.mediaElements.values()) {
          if (entry.type === 'video' && entry.el && entry.el.readyState >= 2) {
            vidEntry = entry;
            break;
          }
        }
        if (vidEntry) {
          ctx.drawImage(vidEntry.el, 0, 0, WIDTH, HEIGHT);
        } else {
          const poster = this.loadImage('/poster-estudio.jpg');
          if (poster && poster.complete && poster.naturalWidth) {
            ctx.drawImage(poster, 0, 0, WIDTH, HEIGHT);
          } else {
            ctx.fillStyle = '#0b0e14';
            ctx.fillRect(0, 0, WIDTH, HEIGHT);
          }
        }
      } else {
        const img = this.loadImage(bg);
        if (img && img.complete && img.naturalWidth) {
          ctx.drawImage(img, 0, 0, WIDTH, HEIGHT);
        } else {
          ctx.fillStyle = '#0b0e14';
          ctx.fillRect(0, 0, WIDTH, HEIGHT);
        }
      }

      const shade = (settings.shade ?? 42) / 100;
      if (shade > 0) {
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
      }
    }

    _drawChromaElement(ctx, el, dx, dy, dw, dh, chromaColor, similarity) {
      const cw = this._chromaCanvas.width;
      const ch = this._chromaCanvas.height;
      const cctx = this._chromaCtx;
      cctx.clearRect(0, 0, cw, ch);
      cctx.drawImage(el, 0, 0, cw, ch);
      const frame = cctx.getImageData(0, 0, cw, ch);
      const d = frame.data;
      const [kr, kg, kb] = hexToRgb(chromaColor || '#00ff00');
      const thresh = (similarity || 45) * 2.5;
      for (let i = 0; i < d.length; i += 4) {
        const dist = Math.abs(d[i] - kr) + Math.abs(d[i + 1] - kg) + Math.abs(d[i + 2] - kb);
        if (dist < thresh) d[i + 3] = 0;
      }
      cctx.putImageData(frame, 0, 0);
      ctx.drawImage(this._chromaCanvas, dx, dy, dw, dh);
    }

    _drawSources(ctx) {
      if (!Array.isArray(this.sources)) return;
      for (const s of this.sources) {
        if (!s.visible) continue;
        const f = s.filters || {};
        const brightness = f.brightness ?? 100;
        const contrast = f.contrast ?? 100;
        ctx.save();
        ctx.globalAlpha = (s.opacity ?? 100) / 100;
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;

        const x = s.x ?? 0;
        const y = s.y ?? 0;
        const w = s.w ?? WIDTH;
        const h = s.h ?? HEIGHT;

        if (s.type === 'text') {
          ctx.fillStyle = s.bgColor || 'rgba(19, 20, 26, 0.72)';
          if (s.box) ctx.fillRect(x, y, w, h);
          ctx.fillStyle = s.color || '#ffffff';
          ctx.font = `700 ${s.fontSize || 48}px Inter, system-ui, sans-serif`;
          ctx.textAlign = s.align || 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = 12;
          ctx.fillText(s.text || '', x + w / 2, y + h / 2, w - 40);
        } else {
          const entry = this.mediaElements.get(s.id);
          const el = entry ? entry.el : (s.type === 'image' ? this.loadImage(s.src || '/img/icon-pulsodefe.jpg') : null);
          const ready = el && ((el.readyState >= 2) || (el.complete && el.naturalWidth > 0));
          if (ready) {
            if (f.chroma) {
              this._drawChromaElement(ctx, el, x, y, w, h, f.chromaColor, f.chromaSimilarity);
            } else {
              ctx.drawImage(el, x, y, w, h);
            }
          }
        }
        ctx.restore();
      }
    }

    _drawSlideOverlay(ctx, ref, isProgram) {
      const state = this.state;
      if (!state) return;

      if (isProgram && state.live?.black) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        return;
      }

      if (isProgram && state.live?.logo) {
        const logo = this.loadImage('/img/icon-pulsodefe.jpg');
        if (logo && logo.complete && logo.naturalWidth) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(WIDTH / 2, HEIGHT / 2 - 70, 120, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(logo, WIDTH / 2 - 120, HEIGHT / 2 - 190, 240, 240);
          ctx.restore();
        }
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '800 84px Georgia, serif';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 18;
        ctx.fillText('Pulso de Fe', WIDTH / 2, HEIGHT / 2 + 115);
        ctx.fillStyle = '#F59E0B';
        ctx.font = '700 32px Inter, system-ui, sans-serif';
        ctx.fillText('EVANGELISTA SANTIAGO DELGADO', WIDTH / 2, HEIGHT / 2 + 170);
        ctx.restore();
        return;
      }

      if (isProgram && state.live?.clear) return;

      const cue = state.cues?.find((c) => c.id === ref?.cue);
      const slide = cue?.slides?.[ref?.slide];
      if (!slide) return;

      const settings = state.settings || {};
      const layout = slide.layout || settings.bibleLayout || 'fullscreen';
      const fontSize = Math.round((settings.fontSize || 42) * 1.35);
      const align = settings.align || 'center';

      ctx.save();
      if (settings.shadow !== 'none') {
        ctx.shadowColor = 'rgba(0,0,0,0.92)';
        ctx.shadowBlur = settings.shadow === 'soft' ? 8 : 20;
        ctx.shadowOffsetY = 3;
      }

      if (layout === 'lower-third') {
        // Barra inferior estilo Reuna / OBS
        const barH = 220;
        const barY = HEIGHT - barH - 48;
        const grad = ctx.createLinearGradient(80, barY, WIDTH - 80, barY);
        grad.addColorStop(0, 'rgba(19, 20, 26, 0.92)');
        grad.addColorStop(1, 'rgba(39, 42, 51, 0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(80, barY, WIDTH - 160, barH);
        ctx.fillStyle = '#476BD7';
        ctx.fillRect(80, barY, 10, barH);

        ctx.fillStyle = '#F59E0B';
        ctx.font = '800 30px Inter, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText((slide.ref || cue.title || '').toUpperCase(), 120, barY + 50);

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 36px Inter, system-ui, sans-serif';
        this._wrapText(ctx, slide.text, 120, barY + 102, WIDTH - 260, 44, 'left', 3);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = align;
        const anchorX = align === 'left' ? 140 : align === 'right' ? WIDTH - 140 : WIDTH / 2;
        this._wrapText(ctx, slide.text, anchorX, HEIGHT / 2 - 40, WIDTH - 280, Math.round(fontSize * 1.28), align, 8);

        if (slide.ref) {
          ctx.fillStyle = '#EABC48';
          ctx.font = '700 32px Inter, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(slide.ref, WIDTH / 2, HEIGHT - 72);
        }
      }
      ctx.restore();
    }

    _wrapText(ctx, text, x, y, maxWidth, lineHeight, align, maxLines) {
      const paragraphs = String(text || '').split('\n');
      const lines = [];
      for (const p of paragraphs) {
        const words = p.split(/\s+/);
        let line = '';
        for (const w of words) {
          const test = line ? line + ' ' + w : w;
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
      }
      const visible = lines.slice(0, maxLines);
      const startY = y - ((visible.length - 1) * lineHeight) / 2;
      visible.forEach((l, i) => {
        ctx.fillText(l, x, startY + i * lineHeight);
      });
    }

    composeTo(ctx, ref, isProgram) {
      if (!ctx || !this.state) return;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      this._drawBackground(ctx, this.state.settings || {});
      this._drawSources(ctx);
      this._drawSlideOverlay(ctx, ref, isProgram);
    }

    renderFrame(now) {
      if (!this.state) return;
      if (this.previewCtx) {
        this.composeTo(this.previewCtx, this.state.preview, false);
      }
      if (this.programCtx) {
        this.composeTo(this.programCtx, this.state.live, true);
        if (this.transition.active) {
          const elapsed = now - this.transition.start;
          const progress = Math.min(1, elapsed / this.transition.duration);
          if (progress >= 1) {
            this.transition.active = false;
          } else {
            this.programCtx.save();
            this.programCtx.globalAlpha = 1 - progress;
            this.programCtx.drawImage(this._snapCanvas, 0, 0, WIDTH, HEIGHT);
            this.programCtx.restore();
          }
        }
      }
    }

    _buildCombinedStream() {
      if (!this.programCanvas) throw new Error('Program canvas no disponible');
      const videoStream = this.programCanvas.captureStream(FPS);
      const tracks = [...videoStream.getVideoTracks()];
      try {
        const audioStream = this.mixer.getMixedStream();
        if (audioStream) tracks.push(...audioStream.getAudioTracks());
      } catch {}
      return new MediaStream(tracks);
    }

    _pickMimeType() {
      const candidates = [
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=h264,opus',
        'video/webm;codecs=vp9,opus',
        'video/webm'
      ];
      return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    }

    startRecording() {
      if (this.isRecording) return;
      const stream = this._buildCombinedStream();
      const mimeType = this._pickMimeType();
      this.recordedChunks = [];
      this.recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 4500000 } : undefined);
      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
      };
      this.recorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pulso-de-fe-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        this.isRecording = false;
        this._onStatus({ type: 'rec-stopped' });
      };
      this.recorder.start(1000);
      this.isRecording = true;
      this._onStatus({ type: 'rec-started' });
    }

    stopRecording() {
      if (this.recorder && this.isRecording) {
        this.recorder.stop();
      }
    }

    startRtmpStream(rtmpUrl) {
      if (this.isStreaming) return;
      if (!rtmpUrl || !/^rtmps?:\/\/.+/i.test(rtmpUrl.trim())) {
        throw new Error('URL RTMP inválida (debe iniciar con rtmp:// o rtmps://)');
      }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const prefix = location.pathname.startsWith('/evangelista') ? '/evangelista' : '';
      const wsUrl = `${proto}//${location.host}${prefix}/ws/rtmp-stream?url=${encodeURIComponent(rtmpUrl.trim())}`;

      const ws = new WebSocket(wsUrl);
      this.rtmpWs = ws;
      this.isStreaming = true;
      this._onStatus({ type: 'rtmp-connecting' });

      ws.onopen = () => {
        const stream = this._buildCombinedStream();
        const mimeType = this._pickMimeType();
        const rec = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : undefined);
        this.rtmpRecorder = rec;
        rec.ondataavailable = async (e) => {
          if (e.data && e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
            const buf = await e.data.arrayBuffer();
            ws.send(buf);
          }
        };
        rec.start(250);
        this._onStatus({ type: 'rtmp-live' });
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'error') this._onStatus({ type: 'rtmp-error', message: msg.message });
        } catch {}
      };

      ws.onerror = () => {
        this._onStatus({ type: 'rtmp-error', message: 'Error de conexión WebSocket RTMP' });
        this.stopRtmpStream();
      };

      ws.onclose = () => {
        this.stopRtmpStream();
      };
    }

    stopRtmpStream() {
      if (this.rtmpRecorder && this.rtmpRecorder.state !== 'inactive') {
        try { this.rtmpRecorder.stop(); } catch {}
      }
      this.rtmpRecorder = null;
      if (this.rtmpWs) {
        try { this.rtmpWs.close(); } catch {}
        this.rtmpWs = null;
      }
      if (this.isStreaming) {
        this.isStreaming = false;
        this._onStatus({ type: 'rtmp-stopped' });
      }
    }
  }

  root.PulsoStudioEngine = StudioEngine;
})(window);
