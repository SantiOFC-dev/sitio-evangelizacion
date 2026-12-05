# Hay Esperanza — Sitio Web de Evangelización y Fe

Un sitio web moderno, accesible y cálido diseñado para compartir el Evangelio de Jesucristo, ofrecer consuelo a través de las promesas de la Biblia, guiar la oración de fe y recibir peticiones de oración de las personas.

---

## 🌟 Características Principales

1. **El Evangelio en 4 Pasos Claros**:
   - Dios te ama profundamente (Jeremías 31:3).
   - La realidad del pecado y la separación (Romanos 3:23).
   - Jesús como respuesta y reconciliación (Juan 14:6, Romanos 5:8).
   - Tu decisión por fe y gracia (Efesios 2:8).

2. **Oración de Fe y Aceptación**:
   - Una oración guiada paso a paso.
   - Botón interactivo *"¡Hice esta oración hoy!"* que despliega una ventana de celebración y los 4 pasos clave para comenzar la vida cristiana (orar, leer la Biblia, buscar iglesia, compartirlo).
   - Botón para contactar directamente por WhatsApp a los nuevos creyentes.

3. **Botiquín Bíblico Interactivo**:
   - Filtros por estado emocional y necesidad: Ansiedad/Estrés, Tristeza/Soledad, Culpa/Perdón, Cansancio/Fuerzas, Dirección/Futuro.
   - Opción con 1 clic para copiar el versículo o compartirlo directamente en WhatsApp.

4. **Devocionales y Reflexiones Breves**:
   - Artículos de 2-3 minutos con lecturas edificantes (*Paz en la tormenta*, *La gracia que no merecíamos*, *Propósito de vida*).
   - Lector modal interactivo con versículo clave y oración de cierre para cada día.

5. **Testimonios Reales de Transformación**:
   - Historias de restauración de vida, paz mental y matrimonios reconciliados.

6. **Buzón de Peticiones de Oración y Acompañamiento**:
   - Formulario sencillo con opción de anonimato o datos de contacto.
   - Envío directo a WhatsApp con mensaje prediseñado listo para enviar.

7. **Música Ambiental Suave (Web Audio API)**:
   - Botón *"Música de Paz"* que reproduce acordes generativos meditativos y pacíficos directamente desde el navegador, sin necesidad de archivos pesados.

---

## 🚀 Cómo Visualizar y Probar la Página

### Backend integrado (recomendado)

El proyecto incluye un backend Node.js con Express y SQLite. Sirve las páginas y expone la API bajo `/api` (también bajo `/evangelista/api`). Se requiere Node.js 22 o superior porque usa `node:sqlite`.

Desde la carpeta del proyecto:

```bash
npm install
ADMIN_PASSWORD='elige-una-clave-segura' npm start
```

El servidor escucha en el puerto `3020` por defecto. Puedes cambiarlo con `PORT`; `HOST` controla la interfaz de red (por defecto `0.0.0.0`). La base de datos se crea en `data/evangelizacion.db` al iniciar.

Variables opcionales:

| Variable | Uso |
| --- | --- |
| `ADMIN_PASSWORD` | Clave requerida para las rutas `/api/admin/*` y el panel. Si falta, las operaciones administrativas quedan rechazadas. |
| `GEMINI_API_KEY` | Habilita el chat de consejería y funciones de generación basadas en Gemini. |
| `GROQ_API_KEY` | Habilita el proveedor Groq de respaldo para el chat. |
| `WHATSAPP_NUMBER` | Número predeterminado para el contacto por WhatsApp. |
| `SITE_URL` | URL pública del sitio para enlaces generados por el servidor. |
| `PORT`, `HOST` | Puerto e interfaz de escucha del servidor. |

Configura las variables en el entorno del proceso o en el gestor de servicios que uses (systemd/PM2). El proyecto no carga automáticamente archivos `.env`.

### Rutas principales de la API

Las consultas devuelven JSON, salvo `GET /api/biblia-audio`, que entrega audio `audio/mpeg`. En producción, la base es `https://pulsodefe.org/api`. Para descubrir rutas y páginas disponibles consulta `GET /api/catalog`; `GET /api/pages` lista el contenido del sitio y `GET /api/pages/:slug` entrega el texto de una página pública. `GET /api/search?q=esperanza` busca en las páginas y en promesas, testimonios aprobados, devocional del día y peticiones publicadas. También funciona el prefijo `/evangelista/api`.

Ejemplos:

```bash
curl https://pulsodefe.org/api/catalog
curl https://pulsodefe.org/api/pages/evangelio
curl 'https://pulsodefe.org/api/search?q=esperanza'
curl 'https://pulsodefe.org/api/biblia-buscar/RV1960?q=salmos%2023'
```

Las rutas administrativas aceptan la clave en `x-admin-password` o como `Authorization: Bearer <clave>`.

| Método y ruta | Función |
| --- | --- |
| `GET /api/health` | Estado del servicio. |
| `GET /api/config`, `GET /api/plan`, `GET /api/promesas`, `GET /api/promesa/hoy` | Configuración pública y recursos de fe. |
| `POST /api/oracion` | Guarda petición de oración o decisión de fe. Enviar `mensaje`; admite `nombre`, `ciudad`, `motivo`, `tipo` y `publica`. |
| `GET /api/oraciones/publicas` | Lista peticiones que la persona autorizó publicar. |
| `POST /api/oracion/:id/amen` | Añade un “Amén” a una petición pública. |
| `GET /api/testimonios`, `POST /api/testimonios` | Consulta testimonios aprobados y envía uno para revisión. |
| `POST /api/chat` | Envía un mensaje al consejero IA; requiere una clave Gemini o Groq. |
| `POST /api/admin/login` | Valida la clave administrativa. |
| `/api/admin/oraciones`, `/api/admin/testimonios`, `/api/admin/config` | Consulta y administra contenido; requiere autenticación administrativa. |
| `PUT /api/admin/config` | Guarda claves Gemini/Groq y configuración de Telegram/WhatsApp desde el panel. Las claves nunca se devuelven al navegador. |
| `POST /api/admin/apis/test` | Prueba la conexión de Gemini y Groq; requiere autenticación administrativa. |
| `GET /api/biblia/:version/:book/:chapter`, `GET /api/biblia-buscar/:version?q=...` | Consulta y busca pasajes bíblicos. `:book` acepta el número (por ejemplo, `19`) o el nombre del libro (por ejemplo, `Salmos`). |

Las rutas de administración completas, incluyendo visitas, Telegram y contenido diario, están implementadas en `server.js`.

### Opción 2: Servidor estático (solo páginas)

Para mostrar archivos HTML sin usar las funciones de API, dentro de `/root/sitio-evangelizacion`:

```bash
python3 -m http.server 8080
```
Luego puedes abrirla en `http://localhost:8080`. En este modo no funcionarán la base de datos, el panel ni las rutas `/api`.

---

## 🌐 Cómo Publicarla en Internet

### En Vercel o Netlify (Gratis y con dominio propio o subdominio):
1. Sube el archivo `index.html` a un repositorio de GitHub (o arrástralo directamente a [Netlify Drop](https://app.netlify.com/drop)).
2. Tu sitio estará en línea en segundos con HTTPS automático.

### En este mismo servidor VPS (Nginx):
Si tienes un dominio o subdominio apuntando a este servidor (por ejemplo `esperanza.tudominio.com`):
1. Crea un archivo en `/etc/nginx/sites-available/esperanza`:
```nginx
server {
    listen 80;
    server_name esperanza.tudominio.com;
    root /root/sitio-evangelizacion;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
2. Actívalo con:
```bash
ln -s /etc/nginx/sites-available/esperanza /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```
3. Genera el certificado SSL gratis con Let's Encrypt:
```bash
certbot --nginx -d esperanza.tudominio.com
```

---

## ✏️ Personalizaciones Frecuentes

- **Número de WhatsApp de contacto**:
  En el archivo `index.html`, busca `https://wa.me/?text=` y reemplázalo por `https://wa.me/TUNUMEROCONPREFIJO?text=` (por ejemplo: `https://wa.me/34600000000?text=`).
- **Nombre de tu ministerio, iglesia o proyecto personal**:
  Reemplaza el texto "Hay Esperanza" por el nombre de tu ministerio.
- **Agregar más versículos**:
  En el arreglo `promesasData` dentro del script de `index.html`, puedes añadir todos los pasajes bíblicos que desees.
