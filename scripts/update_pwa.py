import glob
import re

pwa_head_block = """  <!-- Web App / PWA Meta Tags -->
  <meta name="theme-color" content="#0f172a">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="Pulso de Fe">
  <meta name="application-name" content="Pulso de Fe">
  <link rel="icon" type="image/png" sizes="32x32" href="/img/favicon-32x32.png">
  <link rel="apple-touch-icon" href="/img/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
"""

html_files = sorted(glob.glob('/root/sitio-evangelizacion/*.html'))
for f in html_files:
    if 'bak' in f or 'offline' in f or 'panel' in f or 'index.html' in f:
        continue
    with open(f, 'r', encoding='utf-8') as fp:
        content = fp.read()

    # Clean old sw.js inline register if any
    content = re.sub(r"if\s*\('serviceWorker'\s*in\s*navigator\)[\s\S]*?navigator\.serviceWorker\.register[^\}]*?\}\s*\}", "", content)
    
    # Clean old relative manifest link if any
    content = re.sub(r'<link\s+rel=["\']manifest["\'][^>]*>', '', content)
    content = re.sub(r'<link\s+rel=["\']apple-touch-icon["\'][^>]*>', '', content)
    content = re.sub(r'<meta\s+name=["\']apple-mobile-web-app-[^>]*>', '', content)

    # Insert pwa_head_block before </head>
    if 'manifest.webmanifest' not in content:
        content = content.replace('</head>', f'{pwa_head_block}\n</head>')

    # Insert pwa-client.js before </body>
    if 'pwa-client.js' not in content:
        content = content.replace('</body>', '  <script src="/pwa-client.js"></script>\n</body>')

    with open(f, 'w', encoding='utf-8') as fp:
        fp.write(content)
    print(f'Updated {f}')
