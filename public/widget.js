(function () {
  var CONTAINER_ID = 'pulso-de-fe-widget';
  var scriptEl = document.currentScript;
  var originBase = 'https://pulsodefe.org';
  try {
    if (scriptEl && scriptEl.src) {
      originBase = new URL(scriptEl.src).origin;
    }
  } catch (_) {}

  function ensureContainer() {
    var el = document.getElementById(CONTAINER_ID);
    if (el) return el;
    el = document.createElement('div');
    el.id = CONTAINER_ID;
    if (scriptEl && scriptEl.parentNode) {
      scriptEl.parentNode.insertBefore(el, scriptEl);
    } else if (document.body) {
      document.body.appendChild(el);
    }
    return el;
  }

  function render(container, verse) {
    var cita = (verse && verse.cita) || 'Salmos 23:1';
    var texto = (verse && verse.texto) || 'Jehová es mi pastor; nada me faltará.';
    var card = document.createElement('aside');
    card.style.cssText = [
      'max-width:480px',
      'background:#0f172a',
      'color:#e2e8f0',
      'border:1px solid rgba(245,158,11,0.35)',
      'border-radius:16px',
      'padding:18px 20px',
      'font-family:system-ui,-apple-system,sans-serif',
      'box-shadow:0 12px 30px rgba(2,6,23,0.45)',
      'line-height:1.55'
    ].join(';');

    var badge = document.createElement('div');
    badge.textContent = '✨ Promesa del Día · Pulso de Fe';
    badge.style.cssText = 'font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#fbbf24;margin-bottom:8px;';

    var quote = document.createElement('blockquote');
    quote.textContent = '“' + texto + '”';
    quote.style.cssText = 'margin:0 0 10px;font-size:15px;font-style:italic;color:#f8fafc;';

    var footer = document.createElement('div');
    footer.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;';

    var cite = document.createElement('strong');
    cite.textContent = cita;
    cite.style.color = '#fbbf24';

    var link = document.createElement('a');
    link.href = originBase + '/promesas';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Leer más →';
    link.style.cssText = 'color:#38bdf8;text-decoration:none;font-weight:600;';

    footer.appendChild(cite);
    footer.appendChild(link);
    card.appendChild(badge);
    card.appendChild(quote);
    card.appendChild(footer);
    container.innerHTML = '';
    container.appendChild(card);
  }

  function init() {
    var container = ensureContainer();
    if (!container) return;
    fetch(originBase + '/api/public/versiculo-hoy')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        render(container, d && d.versiculo ? d.versiculo : null);
      })
      .catch(function () {
        render(container, null);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
