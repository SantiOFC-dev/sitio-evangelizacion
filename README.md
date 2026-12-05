<div align="center">

# ✨ Pulso de Fe — Panel de Plataforma

**Ecosistema Cristiano de Evangelización, Biblia en Línea, Devocionales, Oración, Radio y Multimedia**

[![Sitio Web](https://img.shields.io/badge/Web-pulsodefe.org-f59e0b?style=for-the-badge)](https://pulsodefe.org/)
[![API Docs](https://img.shields.io/badge/API-api.pulsodefe.org%2Fdocs-38bdf8?style=for-the-badge)](https://api.pulsodefe.org/docs)
[![RSS Feed](https://img.shields.io/badge/RSS-Feed%20Diario-fb923c?style=for-the-badge)](https://pulsodefe.org/rss.xml)
[![App Móvil](https://img.shields.io/badge/Capacitor-pulso--de--fe--app-10b981?style=for-the-badge)](https://github.com/SantiOFC-dev/pulso-de-fe-app)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)

[🌐 Sitio Principal](https://pulsodefe.org/) · [📖 Biblia](https://pulsodefe.org/biblia) · [🙏 Muro de Oración](https://pulsodefe.org/oracion) · [🎵 Alabanza](https://pulsodefe.org/alabanza) · [📻 Radio](https://pulsodefe.org/radio) · [📍 Congregarse](https://pulsodefe.org/congregarse) · [📜 Privacidad](https://pulsodefe.org/privacidad)

</div>

---

## 🧭 Accesos Rápidos del Ecosistema

| Módulo | Ruta Web / Endpoint | Estado | Descripción |
| :--- | :--- | :---: | :--- |
| **Inicio y Evangelio** | [`/`](https://pulsodefe.org/) · [`/evangelio`](https://pulsodefe.org/evangelio) | 🟢 Activo | Presentación del Evangelio, promesa diaria y oración de fe. |
| **Biblia en Línea** | [`/biblia`](https://pulsodefe.org/biblia) | 🟢 Activo | Lectura por capítulos, audio, búsqueda y contexto histórico (Wikipedia). |
| **Devocionales** | [`/devocionales`](https://pulsodefe.org/devocionales) | 🟢 Activo | Devocional diario, audio, tarjetas y traductor instantáneo (ES/EN/PT). |
| **Promesas y Fondos HD** | [`/promesas`](https://pulsodefe.org/promesas) | 🟢 Activo | Botiquín bíblico, generador de tarjetas y galería HD libre (Picsum). |
| **Alabanza y Letras** | [`/alabanza`](https://pulsodefe.org/alabanza) | 🟢 Activo | Reproductor cristiano, música instrumental y letras vía LRCLIB. |
| **Radio 24/7** | [`/radio`](https://pulsodefe.org/radio) | 🟢 Activo | Stream propio + emisoras cristianas en vivo vía Radio Browser. |
| **Congregarse y Mapa** | [`/congregarse`](https://pulsodefe.org/congregarse) | 🟢 Activo | Mapa interactivo OpenStreetMap + Leaflet y clima en vivo (Open-Meteo). |
| **Proyección / OBS** | [`/multimedia`](https://pulsodefe.org/multimedia) | 🟢 Activo | Sincronización en tiempo real entre dispositivos vía `live-sync.js`. |
| **Aspectos Legales** | [`/privacidad`](https://pulsodefe.org/privacidad) · [`/terminos`](https://pulsodefe.org/terminos) · [`/cookies`](https://pulsodefe.org/cookies) | 🟢 Activo | Política de privacidad (Ley 8968 CR), términos de uso y banner de cookies. |

---

## 🗺️ Arquitectura General

```mermaid
flowchart LR
  User["Usuario Web / PWA / App Capacitor"] --> Nginx["Nginx + HTTPS"]
  Nginx --> Web["sitio-evangelizacion (Node.js :3020)"]
  Nginx --> Api["api.pulsodefe.org (:3021)"]
  Web --> SQLite[("SQLite data/evangelizacion.db")]
  Web --> OpenAPIs["APIs sin clave (LRCLIB, Deezer, OSM, Open-Meteo, Radio Browser, Wikipedia, Picsum, MyMemory)"]
  Web --> OptAPIs["APIs opcionales (Gemini, Groq, API.Bible, YouTube, Pexels, Turnstile, Resend, OneSignal)"]
  Web --> Bots["Telegram Bot + WhatsApp Bot"]
```

---

## ⚡ Paneles Desplegables (Haz clic para abrir)

<details>
<summary><b>🔓 1. APIs Públicas Abiertas (CORS <code>*</code>, solo lectura, sin clave)</b></summary>

Disponibles directamente desde cualquier app, widget o navegador en `https://pulsodefe.org/api/public/...` (y alias `/api/open/...`):

| Endpoint | Descripción | Prueba rápida |
| :--- | :--- | :--- |
| `GET /api/public/info` | Información del ministerio y catálogo abierto | `curl https://pulsodefe.org/api/public/info` |
| `GET /api/public/versiculo-hoy` | Promesa / versículo del día en JSON | `curl https://pulsodefe.org/api/public/versiculo-hoy` |
| `GET /api/public/promesas?q=` | Búsqueda de promesas bíblicas | `curl 'https://pulsodefe.org/api/public/promesas?q=paz'` |
| `GET /api/public/oraciones` | Peticiones aprobadas del muro de oración | `curl https://pulsodefe.org/api/public/oraciones` |
| `GET /api/public/testimonios` | Testimonios aprobados | `curl https://pulsodefe.org/api/public/testimonios` |
| `GET /api/public/devocional` | Devocional diario vigente | `curl https://pulsodefe.org/api/public/devocional` |
| `GET /api/public/plan` | Plan de fe de 7 días | `curl https://pulsodefe.org/api/public/plan` |
| `GET /api/public/stats` | Contadores públicos del ministerio | `curl https://pulsodefe.org/api/public/stats` |
| `GET /api/public/network` | Diagnóstico de origen y red actual | `curl https://pulsodefe.org/api/public/network` |
| `GET /rss.xml` · `/feed.xml` | Feed RSS 2.0 de promesa y devocional diario | `curl https://pulsodefe.org/rss.xml` |

</details>

<details>
<summary><b>🌍 2. APIs Externas Integradas Sin Clave (listas para usar)</b></summary>

Implementadas en [`external-apis.js`](external-apis.js):

- **LRCLIB** (`GET /api/musica/letras?track=&artist=`): letras de alabanzas.
- **Deezer Public API** (`GET /api/musica/buscar-avanzado?q=`): búsqueda musical con carátulas y previews.
- **OpenStreetMap + Nominatim** (`GET /api/congregarse/mapa?q=`): geocodificación y mapa Leaflet.
- **Open-Meteo** (`GET /api/congregarse/clima?lat=&lon=`): clima actual para cultos y células.
- **Radio Browser** (`GET /api/radio/emisoras?q=christian&lang=spanish`): directorio de emisoras cristianas en vivo.
- **Wikipedia REST API** (`GET /api/biblia/contexto?q=`): contexto histórico y geográfico bíblico.
- **Bible-API.com** (`GET /api/biblia-rapida?ref=`): consulta rápida complementaria a Bolls.life.
- **Picsum Photos** (`GET /api/imagenes/fondos?q=`): fondos HD libres de derechos.
- **MyMemory** (`GET /api/traducir?q=&langpair=es|en`): traducción rápida ES / EN / PT.

</details>

<details>
<summary><b>🔑 3. APIs Opcionales con Clave (configurables vía <code>.env</code> o <code>/panel</code>)</b></summary>

Consulta el estado activo en tiempo real en `GET /api/integraciones/estado`.

| Variable / Clave | Servicio | Función |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | Google Gemini / Groq | Consejero bíblico IA y generación diaria |
| `API_BIBLE_KEY` | API.Bible | Traducciones adicionales (`GET /api/biblia-ext/buscar`) |
| `YOUTUBE_API_KEY` / `YOUTUBE_CHANNEL_ID` | YouTube Data & Live | Búsqueda oficial y detección de transmisión en vivo |
| `PEXELS_API_KEY` / `UNSPLASH_ACCESS_KEY` | Pexels / Unsplash | Fondos HD curados para tarjetas y proyección |
| `ELEVENLABS_API_KEY` | ElevenLabs | Voces naturales para audio devocional |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile | Protección anti-spam en oración y testimonios |
| `RESEND_API_KEY` / `BREVO_API_KEY` | Resend / Brevo | Correos transaccionales (`POST /api/admin/email/test`) |
| `ONESIGNAL_APP_ID` / `ONESIGNAL_REST_API_KEY` / `FCM_SERVER_KEY` | OneSignal / Firebase | Notificaciones push (`POST /api/admin/push`) |
| `AZURACAST_URL` / `ICECAST_STATUS_URL` | AzuraCast / Icecast | Metadata en vivo en `GET /api/radio/now-playing` |
| `SENTRY_DSN` | Sentry | Monitoreo de errores |

</details>

<details>
<summary><b>🛡️ 4. Control de Acceso por Origen, Red y Aspectos Legales</b></summary>

- **CORS por Origen** (`createOriginAndNetworkMiddleware` en [`external-apis.js`](external-apis.js)):
  - Lecturas públicas abiertas (`*`) para `/api/public/*`, `/api/open/*` y consultas abiertas.
  - Orígenes de confianza (`https://*.pulsodefe.org`, `localhost`, `capacitor://localhost`, o lista en `ALLOWED_ORIGINS` / `allowed_origins`) para el resto de endpoints.
- **Políticas de Red / IP**:
  - `BLOCKED_IPS` / `blocked_ips` para bloquear IPs abusivas.
  - `ADMIN_ALLOWED_IPS` / `admin_allowed_ips` para restringir `/api/admin/*` a IPs autorizadas o red privada local.
- **Legal y Privacidad**:
  - [`privacidad.html`](privacidad.html), [`terminos.html`](terminos.html), [`cookies.html`](cookies.html) y banner global de consentimiento en [`public/pwa-client.js`](public/pwa-client.js).

</details>

<details>
<summary><b>🚀 5. Instalación Local, Pruebas y Despliegue</b></summary>

Requiere **Node.js 22+** (usa `node:sqlite`).

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor (puerto 3020 por defecto)
ADMIN_PASSWORD='tu-clave-segura' npm start

# 3. Ejecutar suite de pruebas automáticas
npm test
```

> **Nota:** Para la app móvil Android/iOS (Capacitor + `@capacitor/local-notifications`), consulta el repositorio hermano [`SantiOFC-dev/pulso-de-fe-app`](https://github.com/SantiOFC-dev/pulso-de-fe-app).

</details>

---

<div align="center">
  <sub>© 2026 <strong>Pulso de Fe</strong> · Ministerio Evangelista Santiago Delgado · Pérez Zeledón, Costa Rica 🇨🇷</sub>
</div>
