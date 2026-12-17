/* Haengt an alle eigenen CSS-/JS-Verweise der HTML-Seiten ?v=<Zeitstempel>, damit
   Browser nach einer Aenderung nicht die alte Datei aus dem Cache nehmen.
   Aufruf: node tools/version.mjs  (vor jedem Commit mit CSS-/JS-Aenderungen) */
import { readFileSync, writeFileSync } from 'node:fs';
const v = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
for (const f of ['index.html', 'konfigurator.html', 'en/index.html', 'en/konfigurator.html']) {
  const s = readFileSync(f, 'utf8');
  const n = s.replace(/((?:href|src)="(?:\.\.\/)?assets\/(?:css|js|data)\/[^"?]+)(?:\?v=\d+)?"/g, '$1?v=' + v + '"');
  writeFileSync(f, n);
  console.log(f, (n.match(/\?v=/g) || []).length, 'Verweise');
}
/* Modul-Importe (planer.js -> planer-modell.js, planer-szene.js; start.js -> planer-modell.js) */
for (const f of ['assets/js/planer.js', 'assets/js/start.js']) {
  const s = readFileSync(f, 'utf8');
  const n = s.replace(/(from '\.\/[a-z-]+\.js)(?:\?v=\d+)?'/g, "$1?v=" + v + "'");
  writeFileSync(f, n);
  console.log(f, (n.match(/\?v=/g) || []).length, 'Importe');
}
