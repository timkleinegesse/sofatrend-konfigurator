/* Erzeugt die Vorschaubilder der Vorlagen (assets/img/vorlagen/*.webp) aus dem
   eigenen Konfigurator. Aufruf: node tests/vorlagen-bilder.mjs  (braucht Playwright, python3 mit Pillow) */
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync, unlinkSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PFAD || 'playwright');
const PORT = 8733, BASE = `http://127.0.0.1:${PORT}/`;
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
const src = readFileSync('assets/data/vorlagen.js', 'utf8');
globalThis.window = globalThis; new Function(src)();
mkdirSync('assets/img/vorlagen', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
try {
  for (const v of globalThis.SOFATREND_VORLAGEN) {
    await page.goto(BASE + 'konfigurator.html#' + v.hash, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await page.addStyleTag({ content: '.kf-tools,.kf-hint{display:none!important}' });
    await page.waitForTimeout(200);
    const png = 'assets/img/vorlagen/' + v.slug + '.png';
    await page.locator('.kf-view').screenshot({ path: png });
    execFileSync('python3', ['-c', `from PIL import Image; im=Image.open('${png}'); w,h=im.size; s=min(w/4,h/3); im=im.crop((int(w/2-2*s),int(h/2-1.5*s),int(w/2+2*s),int(h/2+1.5*s))).resize((640,480), Image.LANCZOS); im.save('${png.replace('.png', '.webp')}', quality=82)`]);
    unlinkSync(png);
    console.log('ok', v.slug);
  }
} finally { await browser.close(); server.kill(); }
