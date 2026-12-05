(() => {
  try {
    if (location.pathname.startsWith('/radar') || location.pathname.startsWith('/panel')) return;
    if (navigator.doNotTrack === '1') return;
    const API = 'https://api.pulsodefe.org/api/v1/analytics';
    const k = 'pulso_radar_visitor_v1';
    const genUuid = () => {
      if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
      }
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    };
    let id = '';
    try {
      id = localStorage.getItem(k) || '';
      if (!id) {
        id = genUuid();
        localStorage.setItem(k, id);
      }
    } catch {
      id = genUuid();
    }
    const ua = navigator.userAgent || '';
    const deviceType = /ipad|tablet/i.test(ua)
      ? 'tablet'
      : /mobile|iphone|android/i.test(ua)
        ? 'mobile'
        : 'desktop';
    const q = new URLSearchParams(location.search);
    const campaignCode = (q.get('utm_campaign') || q.get('ref') || '').trim().slice(0, 80) || null;
    const referrerHost = (() => {
      try {
        return document.referrer ? new URL(document.referrer).hostname.slice(0, 150) : '';
      } catch {
        return '';
      }
    })();
    fetch(API + '/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      credentials: 'omit',
      body: JSON.stringify({
        visitorId: id,
        eventType: 'page_view',
        pagePath: (location.pathname || '/').slice(0, 500),
        pageTitle: (document.title || '').slice(0, 200),
        referrerHost,
        deviceType,
        campaignCode
      })
    }).catch(() => {});
  } catch {}
})();
