/**
 * Pulso de Fe — Generador Visual de Tarjetas Bíblicas para Redes Sociales
 * Permite exportar versículos y devocionales en formato Story (9:16), Post (1:1) o Retrato (4:5)
 * con múltiples diseños, temas claros y oscuros, tipografías, iconos y edición de texto.
 */
(function() {
  'use strict';

  const THEMES = {
    noche: {
      name: 'Noche Celestial',
      bgGradient: ['#020617', '#0f172a', '#1e1b4b'],
      glowColor: 'rgba(245, 158, 11, 0.28)',
      accentColor: '#fbbf24',
      textColor: '#f8fafc',
      metaColor: '#94a3b8',
      borderColor: 'rgba(251, 191, 36, 0.35)',
      panelBg: 'rgba(15, 23, 42, 0.55)',
      swatch: '#0f172a',
      light: false
    },
    amanecer: {
      name: 'Amanecer Dorado',
      bgGradient: ['#1e1b4b', '#451a03', '#78350f'],
      glowColor: 'rgba(251, 191, 36, 0.35)',
      accentColor: '#fde047',
      textColor: '#fffbeb',
      metaColor: '#fcd34d',
      borderColor: 'rgba(253, 224, 71, 0.45)',
      panelBg: 'rgba(69, 26, 3, 0.52)',
      swatch: '#b45309',
      light: false
    },
    esmeralda: {
      name: 'Paz Esmeralda',
      bgGradient: ['#022c22', '#064e3b', '#065f46'],
      glowColor: 'rgba(52, 211, 153, 0.25)',
      accentColor: '#6ee7b7',
      textColor: '#ecfdf5',
      metaColor: '#a7f3d0',
      borderColor: 'rgba(110, 231, 183, 0.4)',
      panelBg: 'rgba(2, 44, 34, 0.55)',
      swatch: '#065f46',
      light: false
    },
    purpura: {
      name: 'Gloria Real',
      bgGradient: ['#2e1065', '#3b0764', '#172554'],
      glowColor: 'rgba(192, 132, 252, 0.25)',
      accentColor: '#e9d5ff',
      textColor: '#faf5ff',
      metaColor: '#c084fc',
      borderColor: 'rgba(192, 132, 252, 0.4)',
      panelBg: 'rgba(46, 16, 101, 0.52)',
      swatch: '#581c87',
      light: false
    },
    oceano: {
      name: 'Océano de Paz',
      bgGradient: ['#082f49', '#0c4a6e', '#172554'],
      glowColor: 'rgba(56, 189, 248, 0.28)',
      accentColor: '#7dd3fc',
      textColor: '#f0f9ff',
      metaColor: '#bae6fd',
      borderColor: 'rgba(125, 211, 252, 0.42)',
      panelBg: 'rgba(8, 47, 73, 0.52)',
      swatch: '#0369a1',
      light: false
    },
    rosa: {
      name: 'Rosa de Sarón',
      bgGradient: ['#4a044e', '#881337', '#1e1b4b'],
      glowColor: 'rgba(244, 114, 182, 0.28)',
      accentColor: '#f9a8d4',
      textColor: '#fff1f2',
      metaColor: '#fbcfe8',
      borderColor: 'rgba(249, 168, 212, 0.42)',
      panelBg: 'rgba(74, 4, 78, 0.52)',
      swatch: '#9f1239',
      light: false
    },
    aguas: {
      name: 'Aguas Vivas',
      bgGradient: ['#042f2e', '#115e59', '#164e63'],
      glowColor: 'rgba(45, 212, 191, 0.26)',
      accentColor: '#5eead4',
      textColor: '#f0fdfa',
      metaColor: '#99f6e4',
      borderColor: 'rgba(94, 234, 212, 0.42)',
      panelBg: 'rgba(4, 47, 46, 0.52)',
      swatch: '#0f766e',
      light: false
    },
    cobre: {
      name: 'Cobre Sagrado',
      bgGradient: ['#431407', '#7c2d12', '#292524'],
      glowColor: 'rgba(251, 146, 60, 0.3)',
      accentColor: '#fdba74',
      textColor: '#fff7ed',
      metaColor: '#fed7aa',
      borderColor: 'rgba(253, 186, 116, 0.42)',
      panelBg: 'rgba(67, 20, 7, 0.52)',
      swatch: '#9a3412',
      light: false
    },
    atardecer: {
      name: 'Atardecer Vivo',
      bgGradient: ['#4c0519', '#9a3412', '#78350f'],
      glowColor: 'rgba(253, 224, 71, 0.25)',
      accentColor: '#fde047',
      textColor: '#fff7ed',
      metaColor: '#fed7aa',
      borderColor: 'rgba(253, 224, 71, 0.38)',
      panelBg: 'rgba(76, 5, 25, 0.48)',
      swatch: '#be123c',
      light: false
    },
    pergamino: {
      name: 'Pergamino Claro',
      bgGradient: ['#fdfbf7', '#f5efe2', '#ebe0cb'],
      glowColor: 'rgba(217, 119, 6, 0.14)',
      accentColor: '#b45309',
      textColor: '#1c1917',
      metaColor: '#57534e',
      borderColor: 'rgba(180, 83, 9, 0.32)',
      panelBg: 'rgba(255, 255, 255, 0.65)',
      swatch: '#f5efe2',
      light: true
    },
    cielo: {
      name: 'Cielo Abierto',
      bgGradient: ['#f8fafc', '#e0f2fe', '#dbeafe'],
      glowColor: 'rgba(59, 130, 246, 0.15)',
      accentColor: '#1d4ed8',
      textColor: '#0f172a',
      metaColor: '#475569',
      borderColor: 'rgba(29, 78, 216, 0.28)',
      panelBg: 'rgba(255, 255, 255, 0.68)',
      swatch: '#dbeafe',
      light: true
    },
    olivo: {
      name: 'Monte de Olivos',
      bgGradient: ['#f7fee7', '#ecfdf5', '#d1fae5'],
      glowColor: 'rgba(16, 185, 129, 0.16)',
      accentColor: '#047857',
      textColor: '#064e3b',
      metaColor: '#065f46',
      borderColor: 'rgba(4, 120, 87, 0.3)',
      panelBg: 'rgba(255, 255, 255, 0.65)',
      swatch: '#d1fae5',
      light: true
    }
  };

  const LAYOUTS = {
    clasico: 'Marco Clásico',
    radiante: 'Tarjeta Radiante',
    editorial: 'Editorial Moderno',
    postal: 'Minimalista'
  };

  const FONTS = {
    clasica: { label: 'Clásica', family: '"Cinzel", "Georgia", serif', style: 'italic 500' },
    elegante: { label: 'Elegante', family: '"Georgia", "Times New Roman", serif', style: '600' },
    moderna: { label: 'Moderna', family: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', style: '600' }
  };

  const ICONS = ['✝️', '🕊️', '📖', '✨', '🙏', ''];

  const BACKGROUNDS = {
    none: { label: 'Solo color', src: '' },
    cruz: { label: 'Cruz y Nubes', src: '/img/hero-pulsodefe.jpg' },
    biblia: { label: 'Biblia', src: '/img/biblia-pulsodefe.jpg' },
    aguas: { label: 'Aguas de Paz', src: '/img/paz-aguas.jpg' },
    amanecer: { label: 'Amanecer', src: '/img/libertad-amanecer.jpg' },
    senda: { label: 'Senda', src: '/img/senda-proposito.jpg' },
    esperanza: { label: 'Esperanza', src: '/img/hero-esperanza.jpg' },
    oracion: { label: 'Oración', src: '/img/conectate-oracion.jpg' }
  };

  const bgImageCache = {};
  function getBgImage(src, onLoad) {
    if (!src) return null;
    if (bgImageCache[src]) return bgImageCache[src];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      img.__loaded = true;
      if (typeof onLoad === 'function') onLoad();
    };
    img.src = src;
    bgImageCache[src] = img;
    return img;
  }

  let modalEl = null;
  let currentConfig = {
    text: '',
    ref: '',
    category: 'VERSÍCULO DEL DÍA',
    theme: 'noche',
    background: 'none',
    format: 'story',   // 'story' (1080x1920), 'portrait' (1080x1350), 'post' (1080x1080)
    layout: 'clasico', // 'clasico', 'radiante', 'editorial', 'postal'
    fontStyle: 'clasica',
    icon: '✝️',
    textScale: 'normal' // 'small', 'normal', 'large'
  };

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    }
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = text.split(/\s+/);
    const lines = [];
    let currentLine = '';
    for (const w of words) {
      const testLine = currentLine ? currentLine + ' ' + w : w;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = w;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
    return lines;
  }

  function renderCard(canvas, config) {
    const format = config.format || 'story';
    const isStory = format === 'story';
    const isPortrait = format === 'portrait';
    const width = 1080;
    const height = isStory ? 1920 : (isPortrait ? 1350 : 1080);

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const theme = THEMES[config.theme] || THEMES.noche;
    const layout = LAYOUTS[config.layout] ? config.layout : 'clasico';
    const fontDef = FONTS[config.fontStyle] || FONTS.clasica;

    // 1. Fondo degradado
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, theme.bgGradient[0]);
    bg.addColorStop(0.5, theme.bgGradient[1]);
    bg.addColorStop(1, theme.bgGradient[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 1b. Fondo fotográfico opcional (cover + velo para legibilidad)
    const bgDef = BACKGROUNDS[config.background];
    if (bgDef && bgDef.src) {
      const img = getBgImage(bgDef.src, redraw);
      if (img && img.__loaded && img.naturalWidth > 0) {
        const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        const drawX = (width - drawW) / 2;
        const drawY = (height - drawH) / 2;
        ctx.save();
        ctx.globalAlpha = theme.light ? 0.25 : 0.45;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        ctx.restore();
        const veil = ctx.createLinearGradient(0, 0, 0, height);
        if (theme.light) {
          veil.addColorStop(0, 'rgba(253,251,247,0.72)');
          veil.addColorStop(0.5, 'rgba(253,251,247,0.58)');
          veil.addColorStop(1, 'rgba(253,251,247,0.82)');
        } else {
          veil.addColorStop(0, 'rgba(2,6,23,0.68)');
          veil.addColorStop(0.5, 'rgba(2,6,23,0.52)');
          veil.addColorStop(1, 'rgba(2,6,23,0.82)');
        }
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // 2. Halo celestial de luz
    const glowY = isStory ? 540 : (isPortrait ? 430 : 360);
    const glowR = isStory ? 660 : (isPortrait ? 540 : 460);
    const glow = ctx.createRadialGradient(width / 2, glowY, 30, width / 2, glowY, glowR);
    glow.addColorStop(0, theme.glowColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const pad = isStory ? 64 : 52;

    // 3. Decoración según diseño (layout)
    if (layout === 'clasico') {
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

      const cornerSize = 26;
      ctx.strokeStyle = theme.accentColor;
      ctx.lineWidth = 4;
      [
        [pad - 6, pad + cornerSize, pad - 6, pad - 6, pad + cornerSize, pad - 6],
        [width - pad + 6, pad + cornerSize, width - pad + 6, pad - 6, width - pad - cornerSize, pad - 6],
        [pad - 6, height - pad - cornerSize, pad - 6, height - pad + 6, pad + cornerSize, height - pad + 6],
        [width - pad + 6, height - pad - cornerSize, width - pad + 6, height - pad + 6, width - pad - cornerSize, height - pad + 6]
      ].forEach(([x1, y1, x2, y2, x3, y3]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
      });
    } else if (layout === 'radiante') {
      // Estrellas sutiles
      if (!theme.light) {
        ctx.fillStyle = theme.accentColor;
        const pts = [[180, 220], [890, 290], [230, 1450], [860, 1520], [150, 820], [930, 740]];
        pts.forEach(([sx, sy], i) => {
          if (sy < height - 100) {
            ctx.globalAlpha = 0.25 + (i % 3) * 0.15;
            ctx.beginPath();
            ctx.arc(sx, sy, (i % 2) + 2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      }
      // Tarjeta interior translúcida
      const boxPadX = pad + 18;
      const boxPadY = isStory ? 150 : 95;
      drawRoundRect(ctx, boxPadX, boxPadY, width - boxPadX * 2, height - boxPadY * 2, 42);
      ctx.fillStyle = theme.panelBg;
      ctx.fill();
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (layout === 'editorial') {
      // Barra lateral de acento a la izquierda
      ctx.fillStyle = theme.accentColor;
      ctx.fillRect(pad + 14, pad + 30, 10, height - (pad + 30) * 2);
    } else if (layout === 'postal') {
      // Líneas finas superior e inferior
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad + 40, pad + 20);
      ctx.lineTo(width - pad - 40, pad + 20);
      ctx.moveTo(pad + 40, height - pad - 20);
      ctx.lineTo(width - pad - 40, height - pad - 20);
      ctx.stroke();
    }

    const isLeft = layout === 'editorial';
    const textX = isLeft ? pad + 72 : width / 2;
    ctx.textAlign = isLeft ? 'left' : 'center';

    // 4. Icono y Categoría
    const hasIcon = Boolean(config.icon);
    const iconY = isStory ? (layout === 'radiante' ? 245 : 200) : (isPortrait ? 155 : 125);
    if (hasIcon) {
      ctx.fillStyle = theme.accentColor;
      ctx.font = 'bold 40px serif';
      ctx.fillText(config.icon, textX, iconY);
    }

    const catY = hasIcon ? iconY + (isStory ? 60 : 50) : iconY + 20;
    ctx.fillStyle = theme.accentColor;
    ctx.font = 'bold 23px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText(String(config.category || 'PALABRA DE DIOS').toUpperCase(), textX, catY);
    ctx.letterSpacing = '0px';

    if (!isLeft) {
      const divY = catY + 34;
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 110, divY);
      ctx.lineTo(width / 2 + 110, divY);
      ctx.stroke();
    }

    // 5. Texto del Versículo con auto-ajuste + escala manual
    const rawText = String(config.text || '')
      .replace(/^[\s"«]+|[\s"»]+$/g, '')
      .trim();
    const cleanText = layout === 'editorial' ? rawText : ('«' + rawText + '»');

    let baseFont = 48;
    if (isStory) {
      if (cleanText.length > 260) baseFont = 36;
      else if (cleanText.length > 160) baseFont = 43;
      else if (cleanText.length < 80) baseFont = 54;
    } else if (isPortrait) {
      if (cleanText.length > 260) baseFont = 34;
      else if (cleanText.length > 160) baseFont = 40;
      else if (cleanText.length < 85) baseFont = 50;
      else baseFont = 44;
    } else {
      if (cleanText.length > 250) baseFont = 31;
      else if (cleanText.length > 150) baseFont = 36;
      else if (cleanText.length > 90) baseFont = 41;
      else baseFont = 46;
    }

    const scaleMult = config.textScale === 'small' ? 0.86 : (config.textScale === 'large' ? 1.14 : 1);
    const fontSize = Math.round(baseFont * scaleMult);

    ctx.fillStyle = theme.textColor;
    ctx.font = `${fontDef.style} ${fontSize}px ${fontDef.family}`;
    const maxTextWidth = isLeft ? (width - pad * 2 - 120) : (width - (isStory ? 240 : 210));
    const lineSpacing = Math.round(fontSize * 1.52);

    const lines = wrapLines(ctx, cleanText, maxTextWidth);
    const totalBlockH = lines.length * lineSpacing;
    const centerY = isStory ? (height * 0.49) : (isPortrait ? height * 0.50 : height * 0.50);
    let startY = Math.round(centerY - totalBlockH / 2);

    if (layout === 'editorial') {
      ctx.fillStyle = theme.accentColor;
      ctx.globalAlpha = 0.28;
      ctx.font = 'bold 120px Georgia, serif';
      ctx.fillText('“', textX - 8, startY - 26);
      ctx.globalAlpha = 1;
      ctx.fillStyle = theme.textColor;
      ctx.font = `${fontDef.style} ${fontSize}px ${fontDef.family}`;
    }

    for (const line of lines) {
      ctx.fillText(line, textX, startY);
      startY += lineSpacing;
    }

    // 6. Cita Bíblica
    if (config.ref) {
      const refY = startY + (isStory ? 56 : 38);
      ctx.fillStyle = theme.accentColor;
      ctx.font = 'bold 33px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(isLeft ? `— ${config.ref}` : `— ${config.ref} —`, textX, refY);
    }

    // 7. Footer Ministerial
    const brandY = height - (isStory ? (layout === 'radiante' ? 195 : 138) : (isPortrait ? 105 : 80));
    ctx.fillStyle = theme.accentColor;
    ctx.font = 'bold 23px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('PULSO DE FE', textX, brandY);

    const subBrandY = brandY + 38;
    ctx.fillStyle = theme.metaColor;
    ctx.font = '500 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('pulsodefe.org · Evangelista Santiago Delgado', textX, subBrandY);
  }

  function initModal() {
    if (modalEl) return;

    const themeButtonsHtml = Object.entries(THEMES).map(([key, t]) => `
      <button type="button" data-theme="${key}" class="pulso-theme-btn w-7 h-7 rounded-full border-2 border-slate-600 focus:outline-none transition-transform hover:scale-110" style="background:${t.swatch}" title="${t.name}" aria-label="${t.name}"></button>
    `).join('');

    const layoutButtonsHtml = Object.entries(LAYOUTS).map(([key, label]) => `
      <button type="button" data-layout="${key}" class="pulso-layout-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all border border-slate-700 text-slate-300 hover:text-white">${label}</button>
    `).join('');

    const fontButtonsHtml = Object.entries(FONTS).map(([key, f]) => `
      <button type="button" data-font="${key}" class="pulso-font-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border border-slate-700 text-slate-300 hover:text-white">${f.label}</button>
    `).join('');

    const iconButtonsHtml = ICONS.map((ic) => `
      <button type="button" data-icon="${ic}" class="pulso-icon-btn px-2.5 py-1 rounded-lg text-xs transition-all border border-slate-700 text-slate-300 hover:text-white">${ic || 'Sin icono'}</button>
    `).join('');

    const bgButtonsHtml = Object.entries(BACKGROUNDS).map(([key, b]) => `
      <button type="button" data-bg="${key}" class="pulso-bg-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border border-slate-700 text-slate-300 hover:text-white">${b.label}</button>
    `).join('');

    modalEl = document.createElement('div');
    modalEl.id = 'pulsoCardModal';
    modalEl.className = 'fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 hidden';
    modalEl.innerHTML = `
      <div class="bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-6 max-w-2xl w-full max-h-[93vh] overflow-y-auto shadow-2xl flex flex-col space-y-4 relative">
        <button id="pulsoCardCloseBtn" class="absolute top-4 right-4 text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors" aria-label="Cerrar modal">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
        </button>

        <div class="space-y-0.5 pr-10">
          <span class="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-400 uppercase tracking-wider">
            🎨 Creador de Imágenes Bíblicas
          </span>
          <h3 class="text-lg sm:text-xl font-serif font-bold text-white">Diseña y Comparte tu Tarjeta</h3>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <!-- Preview Canvas -->
          <div class="relative bg-slate-950 rounded-2xl p-3 border border-slate-800 flex items-center justify-center overflow-hidden min-h-[240px] max-h-[380px]">
            <canvas id="pulsoCardCanvas" class="max-w-full max-h-[350px] object-contain rounded-xl shadow-2xl"></canvas>
          </div>

          <!-- Controles de diseño -->
          <div class="space-y-3 text-xs">
            <div class="space-y-1">
              <span class="font-semibold text-slate-300 block">Formato:</span>
              <div class="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                <button type="button" data-format="story" class="pulso-format-btn px-2 py-1.5 rounded-lg font-semibold transition-all">📱 Story 9:16</button>
                <button type="button" data-format="portrait" class="pulso-format-btn px-2 py-1.5 rounded-lg font-semibold transition-all">📲 Feed 4:5</button>
                <button type="button" data-format="post" class="pulso-format-btn px-2 py-1.5 rounded-lg font-semibold transition-all">🖼️ Post 1:1</button>
              </div>
            </div>

            <div class="space-y-1">
              <span class="font-semibold text-slate-300 block">Diseño:</span>
              <div class="grid grid-cols-2 gap-1.5">${layoutButtonsHtml}</div>
            </div>

            <div class="space-y-1">
              <span class="font-semibold text-slate-300 block">Color / Tema:</span>
              <div class="flex flex-wrap gap-2" role="group" aria-label="Paletas de color">${themeButtonsHtml}</div>
            </div>

            <div class="space-y-1">
              <span class="font-semibold text-slate-300 block">Fondo fotográfico:</span>
              <div class="flex flex-wrap gap-1">${bgButtonsHtml}</div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div class="space-y-1">
                <span class="font-semibold text-slate-300 block">Tipografía:</span>
                <div class="flex flex-wrap gap-1">${fontButtonsHtml}</div>
              </div>
              <div class="space-y-1">
                <span class="font-semibold text-slate-300 block">Tamaño texto:</span>
                <div class="flex gap-1">
                  <button type="button" data-scale="small" class="pulso-scale-btn px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300">A-</button>
                  <button type="button" data-scale="normal" class="pulso-scale-btn px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300">Normal</button>
                  <button type="button" data-scale="large" class="pulso-scale-btn px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300">A+</button>
                </div>
              </div>
            </div>

            <div class="space-y-1">
              <span class="font-semibold text-slate-300 block">Símbolo superior:</span>
              <div class="flex flex-wrap gap-1">${iconButtonsHtml}</div>
            </div>

            <details class="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <summary class="cursor-pointer font-semibold text-amber-300 select-none">✏️ Editar texto o cita</summary>
              <div class="mt-2 space-y-2">
                <input id="pulsoInputCategory" type="text" placeholder="Etiqueta superior" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs" />
                <textarea id="pulsoInputText" rows="3" placeholder="Texto del versículo o mensaje" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs"></textarea>
                <input id="pulsoInputRef" type="text" placeholder="Cita bíblica (ej. Salmos 37:5)" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs" />
              </div>
            </details>
          </div>
        </div>

        <!-- Botones de Acción -->
        <div class="pt-3 border-t border-slate-800 flex items-center justify-end gap-3 flex-wrap">
          <button id="pulsoCardShareBtn" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs flex items-center gap-1.5 border border-slate-700 cursor-pointer">
            <span>📲 Compartir</span>
          </button>
          <button id="pulsoCardDownloadBtn" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer">
            <span>⬇️ Descargar PNG</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);

    document.getElementById('pulsoCardCloseBtn').addEventListener('click', closeCardModal);
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeCardModal();
    });

    modalEl.querySelectorAll('.pulso-format-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.format = btn.dataset.format;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-layout-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.layout = btn.dataset.layout;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.theme = btn.dataset.theme;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-bg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.background = btn.dataset.bg;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-font-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.fontStyle = btn.dataset.font;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-scale-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.textScale = btn.dataset.scale;
        syncControlsUI();
        redraw();
      });
    });

    modalEl.querySelectorAll('.pulso-icon-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentConfig.icon = btn.dataset.icon;
        syncControlsUI();
        redraw();
      });
    });

    const inCat = document.getElementById('pulsoInputCategory');
    const inText = document.getElementById('pulsoInputText');
    const inRef = document.getElementById('pulsoInputRef');
    [inCat, inText, inRef].forEach((el) => {
      el.addEventListener('input', () => {
        currentConfig.category = inCat.value;
        currentConfig.text = inText.value;
        currentConfig.ref = inRef.value;
        redraw();
      });
    });

    const downloadBtn = document.getElementById('pulsoCardDownloadBtn');
    downloadBtn.addEventListener('click', () => {
      const canvas = document.getElementById('pulsoCardCanvas');
      if (!canvas) return;
      canvas.toBlob((blob) => {
        if (!blob) return;
        const refName = (currentConfig.ref || 'versiculo').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const filename = `pulso-de-fe-${refName}-${currentConfig.format}.png`;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
      }, 'image/png');
    });

    const shareBtn = document.getElementById('pulsoCardShareBtn');
    shareBtn.addEventListener('click', async () => {
      const canvas = document.getElementById('pulsoCardCanvas');
      if (!canvas) return;
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const refName = (currentConfig.ref || 'versiculo').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const file = new File([blob], `pulso-de-fe-${refName}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: currentConfig.ref || 'Pulso de Fe',
              text: `«${currentConfig.text}» — ${currentConfig.ref} | https://pulsodefe.org`
            });
            return;
          } catch (e) {
            if (e.name !== 'AbortError') console.error('Share error:', e);
          }
        }
        downloadBtn.click();
      }, 'image/png');
    });
  }

  function syncControlsUI() {
    if (!modalEl) return;
    modalEl.querySelectorAll('.pulso-format-btn').forEach((b) => {
      const active = b.dataset.format === currentConfig.format;
      b.className = active
        ? 'pulso-format-btn px-2 py-1.5 rounded-lg font-bold bg-amber-500 text-slate-950 shadow-sm'
        : 'pulso-format-btn px-2 py-1.5 rounded-lg font-semibold text-slate-400 hover:text-white';
    });
    modalEl.querySelectorAll('.pulso-layout-btn').forEach((b) => {
      const active = b.dataset.layout === currentConfig.layout;
      b.className = active
        ? 'pulso-layout-btn px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500/20 border border-amber-400 text-amber-300'
        : 'pulso-layout-btn px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300 hover:text-white';
    });
    modalEl.querySelectorAll('.pulso-theme-btn').forEach((b) => {
      const active = b.dataset.theme === currentConfig.theme;
      b.classList.toggle('border-amber-400', active);
      b.classList.toggle('ring-2', active);
      b.classList.toggle('ring-amber-400', active);
    });
    modalEl.querySelectorAll('.pulso-bg-btn').forEach((b) => {
      const active = b.dataset.bg === currentConfig.background;
      b.className = active
        ? 'pulso-bg-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 border border-amber-400 text-amber-300'
        : 'pulso-bg-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300 hover:text-white';
    });
    modalEl.querySelectorAll('.pulso-font-btn').forEach((b) => {
      const active = b.dataset.font === currentConfig.fontStyle;
      b.className = active
        ? 'pulso-font-btn px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 border border-amber-400 text-amber-300'
        : 'pulso-font-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300 hover:text-white';
    });
    modalEl.querySelectorAll('.pulso-scale-btn').forEach((b) => {
      const active = b.dataset.scale === currentConfig.textScale;
      b.className = active
        ? 'pulso-scale-btn px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-500/20 border border-amber-400 text-amber-300'
        : 'pulso-scale-btn px-2 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 text-slate-300';
    });
    modalEl.querySelectorAll('.pulso-icon-btn').forEach((b) => {
      const active = b.dataset.icon === currentConfig.icon;
      b.className = active
        ? 'pulso-icon-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/20 border border-amber-400 text-amber-300'
        : 'pulso-icon-btn px-2.5 py-1 rounded-lg text-xs border border-slate-700 text-slate-300 hover:text-white';
    });
  }

  function redraw() {
    const canvas = document.getElementById('pulsoCardCanvas');
    if (!canvas) return;
    renderCard(canvas, currentConfig);
  }

  function openCardModal(options) {
    initModal();
    currentConfig = {
      text: options.text || '',
      ref: options.ref || '',
      category: options.category || 'PALABRA DE FE',
      theme: options.theme || 'noche',
      background: options.background || 'none',
      format: options.format || 'story',
      layout: options.layout || 'clasico',
      fontStyle: options.fontStyle || 'clasica',
      icon: options.icon !== undefined ? options.icon : '✝️',
      textScale: options.textScale || 'normal'
    };

    const inCat = document.getElementById('pulsoInputCategory');
    const inText = document.getElementById('pulsoInputText');
    const inRef = document.getElementById('pulsoInputRef');
    if (inCat) inCat.value = currentConfig.category;
    if (inText) inText.value = currentConfig.text;
    if (inRef) inRef.value = currentConfig.ref;

    syncControlsUI();
    modalEl.classList.remove('hidden');
    redraw();
  }

  function closeCardModal() {
    if (modalEl) modalEl.classList.add('hidden');
  }

  window.PulsoCardGenerator = {
    open: openCardModal,
    close: closeCardModal,
    render: renderCard
  };

  window.generarTarjetaVersiculo = function(texto, cita, subtitulo) {
    openCardModal({
      text: texto,
      ref: cita,
      category: subtitulo || 'VERSÍCULO DEL DÍA',
      theme: 'noche',
      format: 'story'
    });
  };
})();
