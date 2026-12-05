(() => {
  if (window.__pulsoI18nLoaded) return;
  window.__pulsoI18nLoaded = true;

  const STORAGE_KEY = 'pulso_lang';
  const SS_CACHE_KEY = 'pulso_i18n_en_v1';

  const DICT_EN = {
    'Inicio': 'Home',
    'Evangelio': 'Gospel',
    'Biblia': 'Bible',
    'Promesas': 'Promises',
    'Devocionales': 'Devotionals',
    'Alabanza': 'Worship',
    'Radio': 'Radio',
    'Oración': 'Prayer',
    'Pedir Oración': 'Ask for Prayer',
    'Muro de Oración': 'Prayer Wall',
    'Testimonios': 'Testimonials',
    'Plan de Fe': 'Faith Plan',
    'Plan de 7 Días': '7-Day Plan',
    'Congregarse': 'Gather',
    'Academias': 'Academies',
    'Pulso de Fe': 'Pulso de Fe',
    'Versículo del Día': 'Verse of the Day',
    'Promesa del Día': 'Promise of the Day',
    'Escuchar': 'Listen',
    'Escuchar en vivo': 'Listen Live',
    'Radio en Vivo': 'Live Radio',
    'Compartir': 'Share',
    'Enviar': 'Send',
    'Enviar petición': 'Send Request',
    'Amén': 'Amen',
    'Leer más': 'Read more',
    'Ver más': 'See more',
    'Volver arriba': 'Back to top',
    'Buscar': 'Search',
    'Cargando...': 'Loading...',
    'Cerrar': 'Close'
  };

  let sessionCache = {};
  try {
    sessionCache = JSON.parse(sessionStorage.getItem(SS_CACHE_KEY) || '{}') || {};
  } catch {
    sessionCache = {};
  }

  function saveSessionCache() {
    try {
      const keys = Object.keys(sessionCache);
      if (keys.length > 600) {
        const trimmed = {};
        for (const k of keys.slice(-400)) trimmed[k] = sessionCache[k];
        sessionCache = trimmed;
      }
      sessionStorage.setItem(SS_CACHE_KEY, JSON.stringify(sessionCache));
    } catch {}
  }

  function getInitialLang() {
    try {
      const q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'es') {
        localStorage.setItem(STORAGE_KEY, q);
        return q;
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'es') return saved;
    } catch {}
    return 'es';
  }

  let currentLang = getInitialLang();
  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  let observer = null;
  let applyTimer = null;
  let isApplying = false;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG']);

  function shouldSkipNode(node) {
    let el = node.nodeType === 1 ? node : node.parentElement;
    while (el) {
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.id === 'pulso-lang-toggle') return true;
      if (el.classList && el.classList.contains('notranslate')) return true;
      if (el.hasAttribute && el.hasAttribute('data-no-translate')) return true;
      el = el.parentElement;
    }
    return false;
  }

  function collectTargets() {
    const textNodes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (shouldSkipNode(n)) continue;
      if (!origTextMap.has(n)) origTextMap.set(n, n.nodeValue);
      const orig = origTextMap.get(n);
      const trimmed = orig.trim();
      if (trimmed.length < 2) continue;
      if (/^[\d\s.,:;!?/()+\-–—|·•°%$€@#]+$/.test(trimmed)) continue;
      if (/^(RV1960|NVI|RVR1960|KJV|NKJV|ESV|NLT|ES|EN)$/i.test(trimmed)) continue;
      textNodes.push({ node: n, orig, trimmed });
    }

    const attrNodes = [];
    document.querySelectorAll('input[placeholder], textarea[placeholder], [title], [aria-label]').forEach((el) => {
      if (shouldSkipNode(el)) return;
      if (!origAttrMap.has(el)) {
        origAttrMap.set(el, {
          placeholder: el.getAttribute('placeholder'),
          title: el.getAttribute('title'),
          ariaLabel: el.getAttribute('aria-label')
        });
      }
      attrNodes.push(el);
    });

    return { textNodes, attrNodes };
  }

  function restoreSpanish() {
    if (!document.body) return;
    isApplying = true;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (origTextMap.has(n)) {
          const orig = origTextMap.get(n);
          if (n.nodeValue !== orig) n.nodeValue = orig;
        }
      }
      document.querySelectorAll('input[placeholder], textarea[placeholder], [title], [aria-label]').forEach((el) => {
        const orig = origAttrMap.get(el);
        if (!orig) return;
        if (orig.placeholder !== null) el.setAttribute('placeholder', orig.placeholder);
        if (orig.title !== null) el.setAttribute('title', orig.title);
        if (orig.ariaLabel !== null) el.setAttribute('aria-label', orig.ariaLabel);
      });
      document.documentElement.lang = 'es';
    } finally {
      isApplying = false;
    }
  }

  function applyCachedTranslations(textNodes, attrNodes) {
    const missing = new Set();
    isApplying = true;
    try {
      for (const item of textNodes) {
        const tr = DICT_EN[item.trimmed] || sessionCache[item.trimmed];
        if (tr) {
          const lead = item.orig.match(/^\s*/)[0];
          const trail = item.orig.match(/\s*$/)[0];
          const nextVal = lead + tr + trail;
          if (item.node.nodeValue !== nextVal) item.node.nodeValue = nextVal;
        } else {
          missing.add(item.trimmed);
        }
      }
      for (const el of attrNodes) {
        const orig = origAttrMap.get(el);
        if (!orig) continue;
        for (const [prop, attr] of [['placeholder', 'placeholder'], ['title', 'title'], ['ariaLabel', 'aria-label']]) {
          const val = orig[prop];
          if (!val || !val.trim()) continue;
          const t = val.trim();
          const tr = DICT_EN[t] || sessionCache[t];
          if (tr) el.setAttribute(attr, tr);
          else missing.add(t);
        }
      }
      document.documentElement.lang = 'en';
    } finally {
      isApplying = false;
    }
    return Array.from(missing);
  }

  async function translateToEnglish() {
    if (!document.body || currentLang !== 'en') return;
    const { textNodes, attrNodes } = collectTargets();
    const missing = applyCachedTranslations(textNodes, attrNodes);
    if (!missing.length) return;

    const apiPrefix = location.pathname.startsWith('/evangelista') ? '/evangelista/api' : '/api';
    for (let i = 0; i < missing.length; i += 60) {
      if (currentLang !== 'en') return;
      const batch = missing.slice(i, i + 60);
      try {
        const res = await fetch(`${apiPrefix}/i18n/translate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: batch })
        });
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.ok && data.translations) {
          Object.assign(sessionCache, data.translations);
          saveSessionCache();
          if (currentLang === 'en') {
            const latest = collectTargets();
            applyCachedTranslations(latest.textNodes, latest.attrNodes);
          }
        }
      } catch {}
    }
  }

  function updateToggleUI() {
    const btn = document.getElementById('pulso-lang-toggle');
    if (!btn) return;
    const esSpan = btn.querySelector('[data-l="es"]');
    const enSpan = btn.querySelector('[data-l="en"]');
    if (esSpan && enSpan) {
      esSpan.style.background = currentLang === 'es' ? '#f59e0b' : 'transparent';
      esSpan.style.color = currentLang === 'es' ? '#0f172a' : '#cbd5e1';
      enSpan.style.background = currentLang === 'en' ? '#f59e0b' : 'transparent';
      enSpan.style.color = currentLang === 'en' ? '#0f172a' : '#cbd5e1';
    }
    btn.title = currentLang === 'es' ? 'Switch to English' : 'Cambiar a Español';
  }

  function setLanguage(lang) {
    currentLang = lang === 'en' ? 'en' : 'es';
    try { localStorage.setItem(STORAGE_KEY, currentLang); } catch {}
    updateToggleUI();
    if (currentLang === 'es') {
      restoreSpanish();
    } else {
      translateToEnglish();
    }
  }

  function mountToggle() {
    if (!document.body || document.getElementById('pulso-lang-toggle')) return;
    if (location.pathname.startsWith('/panel') || location.pathname.startsWith('/radar')) return;

    const wrap = document.createElement('button');
    wrap.id = 'pulso-lang-toggle';
    wrap.type = 'button';
    wrap.className = 'notranslate';
    wrap.setAttribute('aria-label', 'Cambiar idioma / Switch language');
    wrap.style.cssText = [
      'position:fixed', 'top:74px', 'right:14px', 'z-index:9990',
      'display:inline-flex', 'align-items:center', 'gap:2px',
      'padding:3px', 'border-radius:9999px',
      'background:rgba(15,23,42,0.9)', 'border:1px solid rgba(245,158,11,0.45)',
      'box-shadow:0 8px 24px rgba(0,0,0,0.35)', 'backdrop-filter:blur(8px)',
      'font-family:system-ui,-apple-system,sans-serif', 'font-size:11px', 'font-weight:700',
      'cursor:pointer', 'user-select:none'
    ].join(';');

    wrap.innerHTML =
      '<span data-l="es" style="padding:4px 9px;border-radius:9999px;transition:all .15s">ES</span>' +
      '<span data-l="en" style="padding:4px 9px;border-radius:9999px;transition:all .15s">EN</span>';

    wrap.addEventListener('click', () => {
      setLanguage(currentLang === 'es' ? 'en' : 'es');
    });
    document.body.appendChild(wrap);
    updateToggleUI();
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(() => {
      if (isApplying || currentLang !== 'en') return;
      clearTimeout(applyTimer);
      applyTimer = setTimeout(() => {
        if (currentLang === 'en') translateToEnglish();
      }, 220);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function boot() {
    mountToggle();
    startObserver();
    if (currentLang === 'en') {
      translateToEnglish();
    }
  }

  window.pulsoSetLang = setLanguage;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
