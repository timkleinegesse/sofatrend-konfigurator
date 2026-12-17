/* Erzeugt die Kachelbilder der Elemente (assets/img/elemente/<kuerzel>.webp, 480 x 320)
   aus der eigenen 3D-Szene (tests/elemente-buehne.html). Abschlussteile "ueber Eck"
   werden mit dem Armlehnen-Element davor gezeigt, zu dem sie gehoeren.
   Aufruf: node tests/elemente-bilder.mjs  (braucht Playwright, python3 mit Pillow) */
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, unlinkSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PFAD || 'playwright');
const PORT = 8734, BASE = `http://127.0.0.1:${PORT}/`;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
globalThis.window = globalThis;
await import('../assets/data/planer.js');
const M = globalThis.SOFATREND_PLANER.modena;
mkdirSync('assets/img/elemente', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
try {
  for (const k of Object.keys(M.elemente)) {
    const e = M.elemente[k];
    const sr = (k.match(/-(\d+)/) || [])[1] || '100';
    const liste = e.eckAnbau === 'rechts' ? ['1ar-' + sr, k] : e.eckAnbau === 'links' ? [k, '1al-' + sr] : [k];
    await page.goto(BASE + 'tests/elemente-buehne.html?' + liste.join(',') + '/glory/natural-01', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.buehneFertig);
    await page.waitForTimeout(1500);
    const png = 'assets/img/elemente/' + k + '.png';
    await page.locator('#buehne').screenshot({ path: png });
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${png}'); w,h=im.size; s=min(w/3,h/2)*0.86; im=im.crop((int(w/2-1.5*s),int(h/2-s*1.05),int(w/2+1.5*s),int(h/2+s*0.95))).resize((480,320), Image.LANCZOS); im.save('${png.replace('.png', '.webp')}', quality=80)`]);
    unlinkSync(png);
    console.log('ok', k);
  }
} finally { await browser.close(); server.kill(); }
