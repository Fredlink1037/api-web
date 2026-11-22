// Se ejecuta automáticamente en Netlify cada vez que se publica un cambio.
// Genera content/articulos/index.json con la lista de artículos disponibles,
// para que blog.html sepa cuáles mostrar (sin depender de la API de GitHub).
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, 'content', 'articulos');
fs.mkdirSync(dir, { recursive: true });

const archivos = fs.readdirSync(dir)
  .filter(f => f.endsWith('.md'))
  .sort()
  .reverse();

fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(archivos, null, 2));
console.log('Índice de artículos generado:', archivos.length, 'artículo(s)');
