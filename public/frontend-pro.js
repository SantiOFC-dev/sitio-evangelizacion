(() => {
  const bar = document.createElement('div');
  bar.id = 'fp-progress';
  document.body.prepend(bar);

  const topBtn = document.createElement('button');
  topBtn.id = 'fp-top';
  topBtn.setAttribute('aria-label', 'Volver arriba');
  topBtn.textContent = '↑';
  topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  document.body.appendChild(topBtn);

  const nav = document.querySelector('header, nav');
  const page = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('header a, nav a').forEach(a => {
    const href = (a.getAttribute('href') || '').split('/').pop();
    if (href === page) a.classList.add('fp-active');
  });

  const onScroll = () => {
    const h = document.documentElement;
    const pct = (h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) * 100;
    bar.style.width = Math.min(100, Math.max(0, pct)) + '%';
    topBtn.classList.toggle('fp-show', h.scrollTop > 320);
    if (nav) nav.classList.toggle('fp-scrolled', h.scrollTop > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const items = document.querySelectorAll('main section, article, .card, .vf-glass-card, .vf-banner');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('fp-visible'); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    items.forEach(el => { el.classList.add('fp-reveal'); io.observe(el); });
  }
})();
