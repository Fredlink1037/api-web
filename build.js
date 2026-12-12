// Se ejecuta automáticamente en Netlify cada vez que se publica un cambio.
//
// 1) Genera content/articulos/index.json con la lista de artículos disponibles,
//    para que blog.html sepa cuáles mostrar (sin depender de la API de GitHub).
// 2) Genera una página corta por artículo en /articulo/<nombre>.html con los datos
//    que leen WhatsApp, Facebook, LinkedIn y X para mostrar la vista previa
//    (título, resumen y portada). Quien abre el enlace pasa directo al artículo.
const fs = require('fs');
const path = require('path');

// Dirección oficial de la página (se puede cambiar con la variable SITE_URL en Netlify)
const SITE = (process.env.SITE_URL || 'https://apipsicologia.com').replace(/\/+$/, '');
const NOMBRE = 'API · Atención Psicológica Integral';
const IMAGEN_POR_DEFECTO = 'img/logo.jpg';

const dir = path.join(__dirname, 'content', 'articulos');
const dirPaginas = path.join(__dirname, 'articulo');
fs.mkdirSync(dir, { recursive: true });

const archivos = fs.readdirSync(dir)
  .filter(f => f.endsWith('.md'))
  .sort()
  .reverse();

fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(archivos, null, 2));
console.log('Índice de artículos generado:', archivos.length, 'artículo(s)');

// ---------- utilidades ----------
function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Mismo cálculo que hace blog.html para armar el enlace para compartir
function slugASCII(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Lee el encabezado (--- ... ---) que genera el panel, incluyendo textos en bloque (>- y |-)
function leerArticulo(texto) {
  const m = texto.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?([\s\S]*)$/);
  const datos = { body: texto };
  if (!m) return datos;
  datos.body = m[2] || '';
  const lineas = m[1].split(/\r?\n/);
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (/^\s/.test(linea)) continue;
    const idx = linea.indexOf(':');
    if (idx === -1) continue;
    const clave = linea.slice(0, idx).trim();
    let valor = linea.slice(idx + 1).trim();
    if (/^[>|][+-]?$/.test(valor)) {
      const partes = [];
      while (i + 1 < lineas.length && (/^\s/.test(lineas[i + 1]) || lineas[i + 1].trim() === '')) {
        partes.push(lineas[++i].trim());
      }
      valor = partes.join(' ').replace(/\s+/g, ' ').trim();
    } else {
      valor = valor.replace(/^["']|["']$/g, '').replace(/\\"/g, '"');
    }
    datos[clave] = valor;
  }
  return datos;
}

function textoPlano(md) {
  return String(md || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function acortar(t, max) {
  t = String(t || '');
  return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '…' : t;
}

function urlAbsoluta(ruta) {
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return SITE + '/' + encodeURI(String(ruta).replace(/^\/+/, ''));
}

// ---------- páginas para compartir ----------
fs.rmSync(dirPaginas, { recursive: true, force: true });
fs.mkdirSync(dirPaginas, { recursive: true });

let generadas = 0;
for (const archivo of archivos) {
  try {
    const slug = archivo.replace(/\.md$/, '');
    const a = leerArticulo(fs.readFileSync(path.join(dir, archivo), 'utf8'));
    const nombrePagina = slugASCII(slug) + '.html';
    const titulo = a.title || 'Artículo';
    const descripcion = acortar(a.resumen || textoPlano(a.body), 200);
    const imagen = urlAbsoluta(a.imagen || IMAGEN_POR_DEFECTO);
    const urlPagina = `${SITE}/articulo/${nombrePagina}`;
    const destino = `/blog.html#${encodeURIComponent(slug)}`;
    const tituloCompleto = `${titulo} · ${NOMBRE}`;

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(tituloCompleto)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${esc(urlPagina)}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">

<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(NOMBRE)}">
<meta property="og:locale" content="es_CO">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${esc(urlPagina)}">
<meta property="og:image" content="${esc(imagen)}">
${a.date ? `<meta property="article:published_time" content="${esc(a.date)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(titulo)}">
<meta name="twitter:description" content="${esc(descripcion)}">
<meta name="twitter:image" content="${esc(imagen)}">

<script>location.replace(${JSON.stringify(destino)});</script>
<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f4eefb;color:#4a4258;text-align:center;padding:60px 20px}a{color:#7b5fb8;font-weight:700}</style>
</head>
<body>
<h1>${esc(titulo)}</h1>
<p>${esc(descripcion)}</p>
<p><a href="${esc(destino)}">Leer el artículo</a></p>
</body>
</html>
`;
    fs.writeFileSync(path.join(dirPaginas, nombrePagina), html);
    generadas++;
  } catch (e) {
    console.warn('No se pudo generar la página para compartir de', archivo, '-', e.message);
  }
}
console.log('Páginas para compartir generadas:', generadas);
