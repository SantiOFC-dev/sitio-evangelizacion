const fs = require('fs');
const path = require('path');

const DOMINIO = 'https://pulsodefe.org';
const RAIZ = path.resolve(__dirname, '..');
const QUITAR_HTML = false; // Cambia a true si Nginx sirve las rutas sin ".html"

const CARPETAS_IGNORADAS = new Set(['node_modules', 'test', 'scripts', 'data', 'img', '.git']);
const ARCHIVOS_IGNORADOS = new Set(['404.html', 'google', 'template.html']);

const urls = [];

function escanear(dir) {
  const entradas = fs.readdirSync(dir, { withFileTypes: true });
  for (const entrada of entradas) {
    if (CARPETAS_IGNORADAS.has(entrada.name)) continue;

    const rutaCompleta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      escanear(rutaCompleta);
    } else if (entrada.isFile() && entrada.name.endsWith('.html')) {
      if (ARCHIVOS_IGNORADOS.has(entrada.name)) continue;

      let rutaRelativa = path.relative(RAIZ, rutaCompleta).replace(/\\/g, '/');

      if (rutaRelativa === 'index.html') {
        rutaRelativa = '';
      } else if (rutaRelativa.endsWith('/index.html')) {
        rutaRelativa = rutaRelativa.slice(0, -10);
      } else if (QUITAR_HTML) {
        rutaRelativa = rutaRelativa.slice(0, -5);
      }

      const lastmod = fs.statSync(rutaCompleta).mtime.toISOString().split('T')[0];
      const prioridad = rutaRelativa === '' ? '1.0' : '0.8';

      urls.push({ loc: `${DOMINIO}/${rutaRelativa}`, lastmod, prioridad });
    }
  }
}

escanear(RAIZ);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <priority>${u.prioridad}</priority>
  </url>`).join('\n')}
</urlset>`;

fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), xml);
console.log(`Listo: sitemap.xml generado con ${urls.length} URLs.`);
