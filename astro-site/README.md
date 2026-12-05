# Pulso de Fe — frontend Astro

Frontend estático (Astro 5 + Tailwind 4 compilado, sin CDN). El backend sigue siendo `../server.js`.

## Uso
```bash
cd astro-site
npm install
npm run dev        # desarrollo en :4321 (API: levanta ../server.js en :3020 y usa proxy, ver abajo)
npm run build      # genera dist/
```
Para servirlo desde Express: `USE_ASTRO=1 npm start` en la carpeta del proyecto. Solo las páginas que existan en `astro-site/dist` se sirven desde Astro; el resto sigue usando los HTML actuales.

## Migrar una página más
1. Crea `src/pages/<slug>.astro` usando `<Base title description>`.
2. Reconstruye (`npm run build`). Express la usa automáticamente en lugar del HTML viejo.
Las landings de oración salen de `src/data/landings.ts`: agrega un objeto y se genera la página.
