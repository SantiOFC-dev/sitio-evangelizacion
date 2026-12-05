(() => {
  const pageTitles = {
    evangelio: 'El Evangelio',
    promesas: 'Promesas Bíblicas',
    devocionales: 'Devocionales',
    congregarse: 'Dónde congregarse',
    oracion: 'Muro de oración',
    'plan-de-fe': 'Plan de fe de 7 días',
    testimonios: 'Testimonios',
    multimedia: 'Videos y predicaciones',
    biblia: 'Biblia en línea',
    alabanza: 'Alabanza',
    'culto-a-prueba-de-fuego': 'Culto A Prueba de Fuego',
    'celula-villa-ligia': 'Célula Villa Ligia',
    'oracion-ansiedad': 'Oración para la ansiedad',
    'oracion-familia': 'Oración por la familia',
    'oracion-manana': 'Oración de la mañana'
  };

  function getPageSlug() {
    let path = window.location.pathname.replace(/^\/evangelista(?=\/|$)/, '');
    path = path.replace(/^\/+|\/+$/g, '');
    return path || 'inicio';
  }

  function getCostaRicaDateKey() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function renderDailyFocus(main, slug, message, dateKey) {
    let section = document.getElementById('dailyAgentFocus');
    if (!section) {
      section = document.createElement('section');
      section.id = 'dailyAgentFocus';
      section.setAttribute('aria-label', `Reflexión diaria para ${pageTitles[slug]}`);
      section.style.cssText = 'max-width:72rem;margin:1.25rem auto;padding:0 1rem;width:100%;';

      const card = document.createElement('div');
      card.style.cssText = 'border:1px solid rgba(251,191,36,.25);border-radius:1.25rem;background:linear-gradient(135deg,rgba(15,23,42,.94),rgba(2,6,23,.96));padding:1rem 1.25rem;box-shadow:0 16px 40px rgba(0,0,0,.18);';

      const heading = document.createElement('p');
      heading.dataset.dailyTitle = 'true';
      heading.style.cssText = 'margin:0 0 .4rem;color:#fbbf24;font-size:.7rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;';

      const paragraph = document.createElement('p');
      paragraph.dataset.dailyMessage = 'true';
      paragraph.style.cssText = 'margin:0;color:#e2e8f0;font-size:.9rem;line-height:1.7;';

      card.append(heading, paragraph);
      section.append(card);

      const pageHeading = main.querySelector('h1');
      const intro = pageHeading?.closest('section');
      if (intro && main.contains(intro)) intro.insertAdjacentElement('afterend', section);
      else main.prepend(section);
    }

    const date = new Date(`${dateKey}T12:00:00-06:00`);
    const dateLabel = new Intl.DateTimeFormat('es-CR', {
      timeZone: 'America/Costa_Rica', day: 'numeric', month: 'long'
    }).format(date);
    section.querySelector('[data-daily-title]').textContent = `Enfoque de hoy · ${pageTitles[slug]} · ${dateLabel}`;
    section.querySelector('[data-daily-message]').textContent = message;
    section.dataset.date = dateKey;
  }

  const slug = getPageSlug();
  if (slug === 'inicio' || !pageTitles[slug]) return;

  const main = document.querySelector('main');
  if (!main) return;
  let currentDate = getCostaRicaDateKey();

  async function loadDailyFocus(expectedDate) {
    try {
      const apiPrefix = window.location.pathname.startsWith('/evangelista/') ? '/evangelista/api' : '/api';
      const response = await fetch(`${apiPrefix}/daily-agent`, { cache: 'no-store' });
      const data = await response.json();
      const message = data?.daily?.paginas?.[slug];
      if (!data?.ok || !message || getCostaRicaDateKey() !== expectedDate) return;
      if (data.daily.date && data.daily.date !== expectedDate) return;
      renderDailyFocus(main, slug, message, expectedDate);
    } catch (_error) {
      // La página mantiene su contenido si el servicio diario no está disponible.
    }
  }

  loadDailyFocus(currentDate);
  window.addEventListener('pulso:reconnected', () => {
    currentDate = getCostaRicaDateKey();
    loadDailyFocus(currentDate);
  });
  setInterval(() => {
    const nextDate = getCostaRicaDateKey();
    if (nextDate === currentDate) return;
    currentDate = nextDate;
    loadDailyFocus(currentDate);
  }, 60000);
})();
