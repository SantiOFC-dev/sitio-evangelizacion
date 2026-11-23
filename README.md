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

### Opción 1: Servidor Local Rápido (Python)
Dentro de la carpeta `/root/sitio-evangelizacion`:
```bash
python3 -m http.server 8080
```
Luego puedes abrirla en `http://localhost:8080` o la IP de tu servidor.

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
