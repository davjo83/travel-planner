// Empaqueta la carpeta public/ dentro del Worker (server/assets.js).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const raiz = new URL('./public/', import.meta.url).pathname;
const assets = {};
(function recorrer(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) recorrer(p);
    else assets['/' + relative(raiz, p).split('\\').join('/')] = { type: TIPOS[extname(f)] || 'application/octet-stream', b64: readFileSync(p).toString('base64') };
  }
})(raiz);
writeFileSync(new URL('./server/assets.js', import.meta.url), '// Generado por build.mjs — no editar\nexport const ASSETS = ' + JSON.stringify(assets) + ';\n');
console.log('Archivos empaquetados:', Object.keys(assets).length);
