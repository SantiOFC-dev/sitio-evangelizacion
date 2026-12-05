/**
 * Pulso de Fe — PWA Client Controller & Web App Suite
 * Brinda soporte de Web App instalable, mini-reproductor global de paz,
 * buscador bíblico universal (Ctrl+K) y gestor de promesas favoritas offline,
 * manteniendo 100% el estilo y diseño web original.
 */
(() => {
  let deferredInstallPrompt = null;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  // ==========================================
  // 1. REGISTRO DEL SERVICE WORKER
  // ==========================================
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
        refreshing = true;
        window.location.reload();
      });

      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then((reg) => {
          setInterval(() => {
            if (navigator.onLine) reg.update().catch(() => {});
          }, 5 * 60 * 1000);
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible' && navigator.onLine) {
              reg.update().catch(() => {});
            }
          });
          reg.onupdatefound = () => {
            const installing = reg.installing;
            if (installing) {
              installing.onstatechange = () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  showToast('Actualizando Pulso de Fe a la última versión...', 'info');
                }
              };
            }
          };
        })
        .catch((err) => console.debug('[PWA] SW:', err));
    });
  }

  // ==========================================
  // 2. INSTALACIÓN DE LA WEB APP
  // ==========================================
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    displayInstallUI(true);
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    displayInstallUI(false);
    showToast('¡Bendiciones! Pulso de Fe quedó instalada en tu dispositivo. 🕊️', 'success');
  });

  function displayInstallUI(show) {
    if (isStandalone) return;
    const btns = document.querySelectorAll('.pwa-install-btn');
    btns.forEach((btn) => {
      if (show) {
        btn.classList.remove('hidden');
        btn.classList.add('inline-flex');
      } else {
        btn.classList.add('hidden');
        btn.classList.remove('inline-flex');
      }
    });
  }

  window.triggerPwaInstall = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        displayInstallUI(false);
      }
      deferredInstallPrompt = null;
      return;
    }

    if (isIOS) {
      showIOSInstructions();
      return;
    }

    showGeneralInstructions();
  };

  function showIOSInstructions() {
    removeModal('pwaGuideModal');
    const modal = document.createElement('div');
    modal.id = 'pwaGuideModal';
    modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-500/30 rounded-2xl max-w-sm w-full p-6 text-slate-100 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-2 border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="text-xl">📱</span>
            <h3 class="font-bold text-base text-amber-400">Instalar en tu iPhone o iPad</h3>
          </div>
          <button onclick="document.getElementById('pwaGuideModal').remove()" class="text-slate-400 hover:text-white p-1">✕</button>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">
          Para añadir la Web App de <b>Pulso de Fe</b> a tu pantalla de inicio:
        </p>
        <ol class="text-xs text-slate-300 space-y-2 list-decimal pl-4">
          <li>Toca el botón <b>Compartir</b> <span class="inline-block px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300">⎋</span> en la barra de Safari.</li>
          <li>Desplázate hacia abajo y selecciona <b>«Añadir a pantalla de inicio»</b> <span class="inline-block px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300">➕</span>.</li>
          <li>Presiona <b>«Añadir»</b> arriba a la derecha.</li>
        </ol>
        <button onclick="document.getElementById('pwaGuideModal').remove()" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold text-xs shadow-md">
          Entendido
        </button>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function showGeneralInstructions() {
    removeModal('pwaGuideModal');
    const modal = document.createElement('div');
    modal.id = 'pwaGuideModal';
    modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-500/30 rounded-2xl max-w-sm w-full p-6 text-slate-100 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-2 border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="text-xl">🌐</span>
            <h3 class="font-bold text-base text-amber-400">Instalar Web App</h3>
          </div>
          <button onclick="document.getElementById('pwaGuideModal').remove()" class="text-slate-400 hover:text-white p-1">✕</button>
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">
          Puedes agregar Pulso de Fe a tus aplicaciones o pantalla de inicio:
        </p>
        <p class="text-xs text-slate-400">
          En el menú de tu navegador (los tres puntos <b>⋮</b> arriba a la derecha), selecciona <b>«Instalar aplicación»</b> o <b>«Agregar a la pantalla principal»</b>.
        </p>
        <button onclick="document.getElementById('pwaGuideModal').remove()" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold text-xs shadow-md">
          Cerrar
        </button>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function removeModal(id) {
    const prev = document.getElementById(id);
    if (prev) prev.remove();
  }

  // ==========================================
  // 3. ESTADO ONLINE / OFFLINE + COLA DE SINCRONIZACIÓN
  // ==========================================
  const OFFLINE_QUEUE_KEY = 'pf_offline_queue';

  function readOfflineQueue() {
    try {
      const arr = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function writeOfflineQueue(arr) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(arr)); } catch (_) {}
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine) return 0;
    const queue = readOfflineQueue();
    if (!queue.length) return 0;
    const remaining = [];
    let synced = 0;
    for (const item of queue) {
      try {
        const res = await fetch(item.url, {
          method: item.method || 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: item.body ? JSON.stringify(item.body) : undefined
        });
        if (res.ok) synced += 1;
        else if (res.status >= 500) remaining.push(item);
      } catch (_) {
        remaining.push(item);
      }
    }
    writeOfflineQueue(remaining);
    if (synced > 0) {
      showToast(`✅ Se sincronizaron ${synced} envío(s) pendientes al volver la conexión.`, 'success');
    }
    return synced;
  }

  window.PulsoOfflineQueue = {
    enqueue(url, body, method = 'POST') {
      const queue = readOfflineQueue();
      queue.push({ url, body, method, queuedAt: new Date().toISOString() });
      writeOfflineQueue(queue.slice(-30));
    },
    flush: flushOfflineQueue
  };

  function setupNetworkStatus() {
    let offlineBanner = document.getElementById('pwaNetworkBanner');
    if (!offlineBanner) {
      offlineBanner = document.createElement('div');
      offlineBanner.id = 'pwaNetworkBanner';
      offlineBanner.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl transition-all duration-300 pointer-events-none opacity-0 translate-y-4';
      document.body.appendChild(offlineBanner);
    }

    const updateStatus = async () => {
      if (!navigator.onLine) {
        offlineBanner.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl transition-all duration-300 pointer-events-auto opacity-100 translate-y-0 bg-slate-900 border border-amber-500/40 text-amber-300 flex items-center gap-2';
        offlineBanner.innerHTML = '<span>📶</span> Modo sin conexión activo — Puedes seguir leyendo la Biblia y promesas.';
      } else {
        await flushOfflineQueue();
        window.dispatchEvent(new CustomEvent('pulso:reconnected'));
        if (typeof window.cargarMuroOracion === 'function') {
          try { window.cargarMuroOracion(); } catch (_) {}
        }
        if (offlineBanner.classList.contains('opacity-100')) {
          offlineBanner.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl transition-all duration-300 pointer-events-none opacity-100 translate-y-0 bg-emerald-950 border border-emerald-500/40 text-emerald-300 flex items-center gap-2';
          offlineBanner.innerHTML = '<span>✅</span> Conexión restablecida · Datos actualizados en tiempo real.';
          setTimeout(() => {
            offlineBanner.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl transition-all duration-300 pointer-events-none opacity-0 translate-y-4';
          }, 3000);
        }
      }
    };

    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    if (!navigator.onLine) updateStatus();
    else flushOfflineQueue();

    // Actualiza datos dinámicos en tiempo real cada 60s mientras la app esté abierta y visible
    setInterval(() => {
      if (!navigator.onLine || document.visibilityState !== 'visible') return;
      window.dispatchEvent(new CustomEvent('pulso:reconnected'));
      if (typeof window.cargarMuroOracion === 'function') {
        try { window.cargarMuroOracion(); } catch (_) {}
      }
    }, 60 * 1000);
  }

  function showToast(msg, type = 'info') {
    const toast = document.createElement('div');
    const color = type === 'success' ? 'bg-emerald-950 border-emerald-500/40 text-emerald-300' : 'bg-slate-900 border-amber-500/40 text-amber-300';
    toast.className = `fixed top-5 right-5 z-50 px-4 py-3 rounded-xl border text-xs font-semibold shadow-xl transition-all duration-300 ${color}`;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('opacity-0', '-translate-y-2');
      setTimeout(() => toast.remove(), 400);
    }, 3800);
  }

  // ==========================================
  // 4. MINI-REPRODUCTOR GLOBAL DE PAZ Y ALABANZA
  // ==========================================
  let audioCtx = null;
  let masterGain = null;
  let chordInterval = null;
  let isPlayingAudio = false;

  const CHORD_PROGRESSIONS = [
    [130.81, 164.81, 196.00, 246.94], // Cmaj7
    [110.00, 146.83, 174.61, 220.00], // Dm7
    [98.00, 130.81, 164.81, 196.00],  // G/B
    [110.00, 130.81, 164.81, 196.00]  // Am7
  ];

  function initAudio() {
    if (audioCtx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);
  }

  function playAmbientPad() {
    if (!audioCtx) initAudio();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    let step = 0;
    const playNextChord = () => {
      if (!isPlayingAudio || !audioCtx) return;
      const freqs = CHORD_PROGRESSIONS[step % CHORD_PROGRESSIONS.length];
      const now = audioCtx.currentTime;
      const chordDuration = 5.5;

      freqs.forEach((freq) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(450, now);
        filter.frequency.exponentialRampToValueAtTime(800, now + 2.5);
        filter.frequency.exponentialRampToValueAtTime(350, now + chordDuration);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 1.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + chordDuration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        osc.start(now);
        osc.stop(now + chordDuration + 0.5);
      });

      step++;
    };

    playNextChord();
    chordInterval = setInterval(playNextChord, 5000);
  }

  let liveRadioAudio = null;

  function stopAmbientAudio() {
    isPlayingAudio = false;
    if (liveRadioAudio) {
      try {
        liveRadioAudio.pause();
        liveRadioAudio.removeAttribute('src');
        liveRadioAudio.load();
      } catch (_) {}
    }
    if (chordInterval) clearInterval(chordInterval);
    chordInterval = null;
    if (audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend();
    }
    updateAudioUI(false);
  }

  async function refreshMiniPlayerTrack() {
    const sub = document.getElementById('pwaMiniTrackName');
    if (!sub || !navigator.onLine) return;
    try {
      const apiBase = window.location.pathname.startsWith('/evangelista') ? '/evangelista/api' : '/api';
      const r = await fetch(`${apiBase}/radio/now-playing`, { cache: 'no-store' });
      const d = await r.json();
      if (d && d.ok && d.currentTrack?.name) {
        sub.textContent = d.currentTrack.name.slice(0, 34);
      }
    } catch (_) {}
  }

  function startAmbientAudio() {
    isPlayingAudio = true;
    if (navigator.onLine) {
      try {
        if (!liveRadioAudio) {
          liveRadioAudio = new Audio();
          liveRadioAudio.preload = 'none';
        }
        const apiBase = window.location.pathname.startsWith('/evangelista') ? '/evangelista/api' : '/api';
        liveRadioAudio.src = `${apiBase}/radio/stream?t=${Date.now()}`;
        liveRadioAudio.play().catch(() => {
          playAmbientPad();
        });
        refreshMiniPlayerTrack();
      } catch (_) {
        playAmbientPad();
      }
    } else {
      playAmbientPad();
    }
    updateAudioUI(true);
  }

  window.toggleAmbientAudio = () => {
    if (isPlayingAudio) {
      stopAmbientAudio();
    } else {
      startAmbientAudio();
    }
  };

  function updateAudioUI(playing) {
    const mini = document.getElementById('pwaGlobalPlayer');
    const playBtn = document.getElementById('pwaMiniPlayBtn');
    if (playBtn) {
      playBtn.innerHTML = playing ? '⏸' : '▶';
    }
    if (mini) {
      if (playing) {
        mini.classList.remove('hidden');
        mini.classList.add('flex');
      }
    }
    // Sincronizar botón de la portada si existe
    const homeAudioText = document.getElementById('audioStatusText');
    if (homeAudioText) {
      homeAudioText.textContent = playing ? 'Pausar Paz' : 'Música de Paz';
    }
  }

  function ensureFloatingLayoutStyles() {
    if (document.getElementById('pwaFloatingLayoutStyle')) return;
    const style = document.createElement('style');
    style.id = 'pwaFloatingLayoutStyle';
    style.textContent = `
      #floatingWhatsAppBtn.pwa-wa-with-chat {
        bottom: 1rem;
        left: 1rem;
        right: auto;
      }
      @media (min-width: 640px) {
        #floatingWhatsAppBtn.pwa-wa-with-chat {
          bottom: 4.75rem;
          left: auto;
          right: 1.25rem;
        }
      }
      #floatingWhatsAppBtn.pwa-wa-with-cta {
        bottom: 5rem;
        right: 1rem;
      }
      @media (min-width: 640px) {
        #floatingWhatsAppBtn.pwa-wa-with-cta {
          bottom: 1.25rem;
          right: 1.25rem;
        }
      }
      #pwaGlobalPlayer {
        top: 4.75rem;
        right: 1rem;
      }
      @media (min-width: 640px) {
        #pwaGlobalPlayer {
          right: 1.25rem;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function injectMiniPlayer() {
    if (document.getElementById('pwaGlobalPlayer')) return;
    ensureFloatingLayoutStyles();
    const bar = document.createElement('aside');
    bar.id = 'pwaGlobalPlayer';
    bar.setAttribute('aria-label', 'Reproductor de alabanza y paz');
    bar.className = 'fixed z-40 hidden items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/95 border border-amber-500/30 text-white shadow-2xl backdrop-blur-md text-xs transition-all duration-300';
    bar.innerHTML = `
      <button id="pwaMiniPlayBtn" onclick="toggleAmbientAudio()" class="w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center font-bold text-xs transition-transform active:scale-95 shadow">
        ▶
      </button>
      <div class="leading-tight pr-1">
        <span class="block font-semibold text-amber-300 text-[11px]">Radio Pulso de Fe 24/7</span>
        <span id="pwaMiniTrackName" class="text-[10px] text-slate-400">Adoración en vivo</span>
      </div>
      <a href="/radio" class="text-slate-400 hover:text-amber-400 text-sm px-1" title="Abrir Radio 24/7">📻</a>
      <button onclick="document.getElementById('pwaGlobalPlayer').classList.add('hidden')" class="text-slate-500 hover:text-white text-xs pl-1" title="Ocultar">✕</button>
    `;
    document.body.appendChild(bar);
  }

  function injectWhatsAppButton() {
    if (document.getElementById('floatingWhatsAppBtn') || document.getElementById('mobileBibleBar')) return;
    ensureFloatingLayoutStyles();
    const hasAiChat = Boolean(document.getElementById('aiChatWidget'));
    const hasCtaBar = document.body.classList.contains('pb-20');
    const posClass = hasAiChat
      ? 'pwa-wa-with-chat'
      : (hasCtaBar ? 'pwa-wa-with-cta' : 'bottom-4 right-4 sm:bottom-5 sm:right-5');
    const btn = document.createElement('a');
    btn.id = 'floatingWhatsAppBtn';
    btn.href = 'https://wa.me/50689418680?text=Hola%20Evangelista%20Santiago%2C%20necesito%20apoyo%20en%20oraci%C3%B3n%20urgente%20por%20favor';
    btn.target = '_blank';
    btn.rel = 'noopener noreferrer';
    btn.setAttribute('aria-label', 'Pedir oración urgente por WhatsApp al Evangelista Santiago');
    btn.className = `fixed ${posClass} z-40 flex items-center gap-2 p-3 sm:px-3.5 sm:py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-xl shadow-emerald-950/60 transition-all hover:scale-105 group border border-emerald-400/40`;
    btn.innerHTML = `
      <span class="relative flex h-2.5 w-2.5">
        <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
        <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
      </span>
      <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.007c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.275.072.376-.044c.101-.116.433-.506.549-.68.116-.174.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.419-.101.824z"/></svg>
      <span class="hidden sm:inline">Oración Urgente</span>
    `;
    document.body.appendChild(btn);
  }

  // ==========================================
  // 5. GESTOR DE PROMESAS Y FAVORITOS OFFLINE
  // ==========================================
  const FAVORITES_KEY = 'pulsodefe_favoritos';

  window.getPwaFavorites = () => {
    try {
      return JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    } catch (_) {
      return [];
    }
  };

  window.togglePwaFavorite = (item) => {
    const list = window.getPwaFavorites();
    const idx = list.findIndex((fav) => fav.id === item.id || (fav.ref === item.ref && fav.text === item.text));
    if (idx >= 0) {
      list.splice(idx, 1);
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
      showToast('Eliminado de tus favoritos.', 'info');
      updateFavoriteButtons();
      return false;
    } else {
      list.unshift({
        id: item.id || 'fav_' + Date.now(),
        ref: item.ref || 'Cita Bíblica',
        text: item.text || '',
        category: item.category || 'General',
        savedAt: new Date().toLocaleDateString('es-CR')
      });
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
      showToast('⭐ ¡Guardado en tus favoritos!', 'success');
      updateFavoriteButtons();
      return true;
    }
  };

  window.isPwaFavorite = (refOrId) => {
    const list = window.getPwaFavorites();
    return list.some((fav) => fav.id === refOrId || fav.ref === refOrId);
  };

  function updateFavoriteButtons() {
    document.querySelectorAll('[data-pwa-fav-ref]').forEach((btn) => {
      const ref = btn.getAttribute('data-pwa-fav-ref');
      const isFav = window.isPwaFavorite(ref);
      btn.innerHTML = isFav ? '⭐ En favoritos' : '☆ Guardar';
      btn.className = isFav
        ? 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40'
        : 'px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 hover:text-white border border-slate-700';
    });
  }

  window.openPwaFavoritesModal = () => {
    removeModal('pwaFavoritesModal');
    const favorites = window.getPwaFavorites();
    const modal = document.createElement('div');
    modal.id = 'pwaFavoritesModal';
    modal.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in';
    
    let itemsHtml = '';
    if (favorites.length === 0) {
      itemsHtml = `
        <div class="text-center py-8 text-slate-400 space-y-2">
          <span class="text-3xl block">📜</span>
          <p class="text-sm font-semibold text-slate-300">Aún no has guardado promesas o versículos.</p>
          <p class="text-xs text-slate-500">Toca el botón ⭐ en las promesas o Biblia para guardarlas en tu botiquín espiritual.</p>
        </div>
      `;
    } else {
      itemsHtml = `
        <div class="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          ${favorites.map((fav) => `
            <div class="p-4 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-amber-400">${escapeHtml(fav.ref)}</span>
                <button onclick="deleteFavorite('${fav.id}')" class="text-slate-400 hover:text-rose-400 p-1" title="Eliminar">🗑️</button>
              </div>
              <p class="text-xs sm:text-sm text-slate-200 italic leading-relaxed">«${escapeHtml(fav.text)}»</p>
              <div class="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                <span>${fav.category ? '🏷️ ' + escapeHtml(fav.category) : ''}</span>
                <button onclick="shareFavoriteText('${escapeHtml(fav.text)}', '${escapeHtml(fav.ref)}')" class="text-amber-300 hover:underline">Compartir 📲</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-500/30 rounded-2xl max-w-lg w-full p-6 text-slate-100 shadow-2xl space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <div class="flex items-center gap-2">
            <span class="text-xl">⭐</span>
            <h3 class="font-bold text-base text-amber-400">Mis Promesas Guardadas</h3>
            <span class="text-xs bg-slate-800 px-2 py-0.5 rounded-full text-slate-300">${favorites.length}</span>
          </div>
          <button onclick="document.getElementById('pwaFavoritesModal').remove()" class="text-slate-400 hover:text-white p-1">✕</button>
        </div>
        ${itemsHtml}
        <button onclick="document.getElementById('pwaFavoritesModal').remove()" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors">
          Cerrar
        </button>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.deleteFavorite = (id) => {
    const list = window.getPwaFavorites().filter((f) => f.id !== id);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
    window.openPwaFavoritesModal();
    updateFavoriteButtons();
  };

  window.shareFavoriteText = (text, ref) => {
    const full = `«${text}» — ${ref}\n\nLeído en Pulso de Fe 🕊️ https://pulsodefe.org`;
    if (navigator.share) {
      navigator.share({ title: 'Promesa Bíblica — Pulso de Fe', text: full }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(full);
      showToast('¡Texto copiado para compartir!', 'success');
    }
  };

  // ==========================================
  // 6. BUSCADOR UNIVERSAL (CTRL + K / 🔍)
  // ==========================================
  const QUICK_PROMISES_DATA = [
    { cat: 'Paz', ref: 'Juan 14:27', text: 'La paz os dejo, mi paz os doy; yo no os la doy como el mundo la da. No se turbe vuestro corazón, ni tenga miedo.', url: '/promesas?tema=paz' },
    { cat: 'Ansiedad', ref: 'Filipenses 4:6-7', text: 'Por nada estéis afanosos, sino sean conocidas vuestras peticiones delante de Dios en toda oración y ruego, con acción de gracias.', url: '/promesas?tema=ansiedad' },
    { cat: 'Fortaleza', ref: 'Isaías 41:10', text: 'No temas, porque yo estoy contigo; no desmayes, porque yo soy tu Dios que te esfuerzo; siempre te ayudaré.', url: '/promesas?tema=fortaleza' },
    { cat: 'Sanidad', ref: 'Jeremías 30:17', text: 'Mas yo haré venir sanidad para ti, y sanaré tus heridas, dice Jehová.', url: '/promesas?tema=sanidad' },
    { cat: 'Provisión', ref: 'Filipenses 4:19', text: 'Mi Dios, pues, suplirá todo lo que os falta conforme a sus riquezas en gloria en Cristo Jesús.', url: '/promesas?tema=provision' },
    { cat: 'Perdón', ref: '1 Juan 1:9', text: 'Si confesamos nuestros pecados, él es fiel y justo para perdonar nuestros pecados, y limpiarnos de toda maldad.', url: '/promesas?tema=perdon' },
    { cat: 'Esperanza', ref: 'Jeremías 29:11', text: 'Porque yo sé los pensamientos que tengo acerca de vosotros, dice Jehová, pensamientos de paz, y no de mal, para daros el fin que esperáis.', url: '/evangelio' }
  ];

  window.openPwaSearchModal = () => {
    removeModal('pwaSearchModal');
    const modal = document.createElement('div');
    modal.id = 'pwaSearchModal';
    modal.className = 'fixed inset-0 z-50 flex items-start justify-center p-4 sm:pt-20 bg-slate-950/85 backdrop-blur-md animate-fade-in';
    modal.innerHTML = `
      <div class="bg-slate-900 border border-amber-500/30 rounded-2xl max-w-xl w-full p-5 text-slate-100 shadow-2xl space-y-4">
        <div class="flex items-center gap-2 pb-2 border-b border-slate-800">
          <span class="text-amber-400 text-lg">🔍</span>
          <input id="pwaSearchInput" type="text" placeholder="Escribe un tema (paz, sanidad, fe, ansiedad, familia)..." class="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none" autofocus />
          <button onclick="document.getElementById('pwaSearchModal').remove()" class="text-slate-400 hover:text-white p-1 text-sm">✕</button>
        </div>

        <div class="flex flex-wrap gap-1.5 pb-1">
          <button onclick="filterPwaSearch('Paz')" class="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs">🕊️ Paz</button>
          <button onclick="filterPwaSearch('Ansiedad')" class="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs">🌿 Ansiedad</button>
          <button onclick="filterPwaSearch('Sanidad')" class="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs">🩹 Sanidad</button>
          <button onclick="filterPwaSearch('Fortaleza')" class="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs">💪 Fortaleza</button>
          <button onclick="filterPwaSearch('Provisión')" class="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs">🌾 Provisión</button>
        </div>

        <div id="pwaSearchResults" class="space-y-2.5 max-h-72 overflow-y-auto pr-1"></div>

        <div class="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
          <span>Pulsa <kbd class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300">Esc</kbd> para salir</span>
          <a href="/biblia" class="text-amber-400 hover:underline">Ir a la Biblia completa →</a>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const input = document.getElementById('pwaSearchInput');
    input.focus();
    input.addEventListener('input', () => renderSearchResults(input.value));
    renderSearchResults('');
  };

  window.filterPwaSearch = (theme) => {
    const input = document.getElementById('pwaSearchInput');
    if (input) {
      input.value = theme;
      renderSearchResults(theme);
    }
  };

  function renderSearchResults(query) {
    const resultsContainer = document.getElementById('pwaSearchResults');
    if (!resultsContainer) return;
    const q = (query || '').toLowerCase().trim();

    const matches = QUICK_PROMISES_DATA.filter((item) => {
      if (!q) return true;
      return item.cat.toLowerCase().includes(q) || item.ref.toLowerCase().includes(q) || item.text.toLowerCase().includes(q);
    });

    if (matches.length === 0) {
      resultsContainer.innerHTML = `
        <div class="text-center py-6 text-slate-400 text-xs">
          No se encontraron promesas exactas para «${escapeHtml(query)}».
          <div class="pt-2"><a href="/biblia" class="text-amber-400 hover:underline">Buscar en el buscador bíblico completo →</a></div>
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = matches.map((item) => `
      <div class="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/60 hover:border-amber-500/40 transition-colors">
        <div class="flex items-center justify-between text-xs mb-1">
          <span class="font-bold text-amber-400">${escapeHtml(item.ref)}</span>
          <span class="text-[10px] px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">${escapeHtml(item.cat)}</span>
        </div>
        <p class="text-xs text-slate-200 line-clamp-2 italic mb-2">«${escapeHtml(item.text)}»</p>
        <div class="flex items-center justify-between text-[11px]">
          <a href="${item.url}" class="text-amber-400 hover:underline font-semibold">Leer y meditar →</a>
          <button onclick="togglePwaFavorite({ ref: '${escapeHtml(item.ref)}', text: '${escapeHtml(item.text)}', category: '${escapeHtml(item.cat)}' })" class="text-slate-400 hover:text-amber-300">⭐ Guardar</button>
        </div>
      </div>
    `).join('');
  }

  // Atajo de teclado universal Ctrl+K o Cmd+K
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      window.openPwaSearchModal();
    }
    if (e.key === 'Escape') {
      removeModal('pwaSearchModal');
      removeModal('pwaFavoritesModal');
      removeModal('pwaGuideModal');
    }
  });

  // ==========================================
  // 7. SELECTOR DE TAMAÑO DE TEXTO (A- / A+)
  // ==========================================
  window.setPwaFontSize = (delta) => {
    const current = Number(localStorage.getItem('pwa_font_scale') || 100);
    const next = Math.max(90, Math.min(135, current + delta));
    localStorage.setItem('pwa_font_scale', next);
    applyFontSize();
    showToast(`Tamaño de letra: ${next}%`, 'info');
  };

  function applyFontSize() {
    const scale = Number(localStorage.getItem('pwa_font_scale') || 100);
    const targets = document.querySelectorAll('.bible-content, .devocional-text, #promesasGrid, #chapterContent');
    targets.forEach((el) => {
      el.style.fontSize = `${scale}%`;
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ==========================================
  // 8. INICIALIZACIÓN
  // ==========================================
  function init() {
    setupNetworkStatus();
    injectMiniPlayer();
    injectWhatsAppButton();
    applyFontSize();
    if (!isStandalone) {
      displayInstallUI(true);
    }
    // Conectar botón ambiental del home si está presente
    const homeAudioBtn = document.getElementById('ambientAudioBtn');
    if (homeAudioBtn) {
      homeAudioBtn.addEventListener('click', (e) => {
        e.preventDefault();
        window.toggleAmbientAudio();
      });
    }
  }

  // En móvil, intercepta enlaces de compartir por WhatsApp (?text=...) para abrir
  // la hoja nativa de compartir o la app directamente sin pasar por whatsapp.com
  document.addEventListener('click', async function (ev) {
    const link = ev.target && ev.target.closest
      ? ev.target.closest('a[href*="wa.me/"][href*="text="], a[href*="api.whatsapp.com/send"][href*="text="], a[href^="whatsapp://send"][href*="text="]')
      : null;
    if (!link) return;
    let text = link.dataset && link.dataset.waText ? link.dataset.waText : '';
    if (!text) {
      try {
        const u = new URL(link.href);
        text = u.searchParams.get('text') || '';
      } catch (_) {}
    }
    if (!text) return;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (isMobile) {
      ev.preventDefault();
      if (navigator.share) {
        try {
          await navigator.share({ text });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      window.location.href = `whatsapp://send?text=${encodeURIComponent(text)}`;
    }
  });

  // Aviso global de cookies y almacenamiento local
  function initCookieNotice() {
    var STORAGE_KEY = 'pulso_cookie_consent';
    var BANNER_ID = 'pulsoCookieBanner';

    function getConsent() {
      try {
        return localStorage.getItem(STORAGE_KEY);
      } catch (_) {
        return null;
      }
    }

    function saveConsent(level) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          level: level,
          updatedAt: new Date().toISOString()
        }));
      } catch (_) {}
      var existing = document.getElementById(BANNER_ID);
      if (existing) existing.remove();
      try {
        window.dispatchEvent(new CustomEvent('pulso:cookie-consent-updated', { detail: { level: level } }));
      } catch (_) {}
    }

    function showBanner() {
      if (document.getElementById(BANNER_ID)) return;
      var base = window.location.pathname.startsWith('/evangelista') ? '/evangelista' : '';
      var banner = document.createElement('div');
      banner.id = BANNER_ID;
      banner.setAttribute('role', 'dialog');
      banner.setAttribute('aria-label', 'Aviso de cookies');
      banner.style.cssText = [
        'position:fixed',
        'left:16px',
        'right:16px',
        'bottom:16px',
        'z-index:9999',
        'max-width:760px',
        'margin:0 auto',
        'background:rgba(15,23,42,0.97)',
        'backdrop-filter:blur(10px)',
        'border:1px solid rgba(245,158,11,0.35)',
        'border-radius:16px',
        'padding:16px 18px',
        'box-shadow:0 20px 45px rgba(2,6,23,0.75)',
        'color:#e2e8f0',
        'font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif',
        'font-size:13px',
        'line-height:1.5',
        'display:flex',
        'flex-wrap:wrap',
        'align-items:center',
        'justify-content:space-between',
        'gap:14px'
      ].join(';');

      var textWrap = document.createElement('div');
      textWrap.style.cssText = 'flex:1 1 320px;';
      textWrap.innerHTML =
        '<strong style="color:#fbbf24;display:block;margin-bottom:2px;">Aviso de Cookies y Privacidad</strong>' +
        'Usamos almacenamiento local y cookies técnicas esenciales (sin rastreo publicitario) para que puedas usar la Biblia, devocionales y funciones offline. ' +
        '<a href="' + base + '/cookies" style="color:#fbbf24;text-decoration:underline;">Aviso de Cookies</a> · ' +
        '<a href="' + base + '/privacidad" style="color:#cbd5e1;text-decoration:underline;">Privacidad</a> · ' +
        '<a href="' + base + '/terminos" style="color:#cbd5e1;text-decoration:underline;">Términos</a>';

      var actions = document.createElement('div');
      actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;';

      var btnEssential = document.createElement('button');
      btnEssential.type = 'button';
      btnEssential.textContent = 'Solo esenciales';
      btnEssential.style.cssText = 'padding:8px 12px;border-radius:10px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;font-weight:600;font-size:12px;cursor:pointer;';
      btnEssential.addEventListener('click', function () { saveConsent('essential'); });

      var btnAccept = document.createElement('button');
      btnAccept.type = 'button';
      btnAccept.textContent = 'Aceptar';
      btnAccept.style.cssText = 'padding:8px 14px;border-radius:10px;border:none;background:#f59e0b;color:#020617;font-weight:700;font-size:12px;cursor:pointer;';
      btnAccept.addEventListener('click', function () { saveConsent('all'); });

      actions.appendChild(btnEssential);
      actions.appendChild(btnAccept);
      banner.appendChild(textWrap);
      banner.appendChild(actions);
      document.body.appendChild(banner);
    }

    window.openCookiePreferences = showBanner;
    if (!getConsent()) {
      showBanner();
    }
  }

  async function initNativeDailyVerseNotifications(force) {
    try {
      var cap = window.Capacitor;
      var plugin = cap && cap.Plugins && cap.Plugins.LocalNotifications;
      if (!plugin) return false;

      var todayKey = new Date().toISOString().slice(0, 10);
      if (!force && localStorage.getItem('pulso_native_notif_date') === todayKey) {
        return true;
      }

      var perm = await plugin.checkPermissions();
      if (perm && perm.display !== 'granted') {
        perm = await plugin.requestPermissions();
      }
      if (!perm || perm.display !== 'granted') return false;

      var base = window.location.pathname.startsWith('/evangelista') ? '/evangelista' : '';
      var verseTitle = 'Promesa del Día — Pulso de Fe';
      var verseBody = 'Abre Pulso de Fe para leer la Palabra de Dios de hoy.';
      try {
        var r = await fetch(base + '/api/public/versiculo-hoy');
        var d = await r.json();
        if (d && d.ok && d.versiculo) {
          verseTitle = '✨ ' + (d.versiculo.cita || 'Promesa del Día');
          verseBody = String(d.versiculo.texto || verseBody).slice(0, 180);
        }
      } catch (_) {}

      await plugin.cancel({ notifications: [{ id: 707 }] }).catch(function () {});
      await plugin.schedule({
        notifications: [{
          id: 707,
          title: verseTitle,
          body: verseBody,
          schedule: { on: { hour: 7, minute: 0 }, allowWhileIdle: true }
        }]
      });
      localStorage.setItem('pulso_native_notif_date', todayKey);
      return true;
    } catch (_) {
      return false;
    }
  }

  window.scheduleDailyVerseReminder = function () {
    return initNativeDailyVerseNotifications(true);
  };

  function initAll() {
    init();
    initCookieNotice();
    initNativeDailyVerseNotifications(false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  if (!window.__pulsoI18nRequested) {
    window.__pulsoI18nRequested = true;
    const s = document.createElement('script');
    s.src = '/i18n-toggle.js';
    s.defer = true;
    document.head.appendChild(s);
  }
})();
