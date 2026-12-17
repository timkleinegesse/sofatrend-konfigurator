/* Rauchtest fuer den 3D-Planer: node tests/planer.e2e.mjs [screenshot-ordner]
   Playwright muss aufloesbar sein (npm i -D playwright) oder per
   PLAYWRIGHT_PFAD=/pfad/zu/node_modules/playwright angegeben werden.
   Startet einen lokalen Server auf dem Repository, prueft Laden, Bedienung,
   Hash und Kontakt-Vorbelegung; Screenshots optional. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PFAD || 'playwright');

const PORT = 8731;
const BASE = `http://127.0.0.1:${PORT}/`;
const shots = process.argv[2] || '';

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));

const fehler = [];
function check(bed, text) { if (!bed) fehler.push(text); console.log((bed ? 'ok   ' : 'FAIL ') + text); }

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const konsole = [];
  page.on('console', m => { if (m.type() === 'error') konsole.push(m.text()); });
  page.on('pageerror', e => konsole.push(String(e)));

  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  check(await page.locator('#planer canvas').count() === 1, 'Canvas vorhanden');
  check(await page.locator('.pl-row__item').count() === 3, 'Standardplanung hat 3 Elemente');
  check((await page.locator('.sr-swatch').count()) === 22, 'REBEL zeigt 22 Farben');
  check(/Modena · 309 × 170 cm/.test(await page.locator('.pl-plan .sr-info__name').innerText()), 'Gesamtmass 309 x 170');

  await page.locator('.pl-tile').nth(1).click();  // 1-Sitzer ohne Armlehne
  check(await page.locator('.pl-row__item').count() === 4, 'Element hinzugefuegt');
  check(await page.evaluate(() => location.hash) === '#modena/al,o,lr,o/rebel/onyx-169/rahmen/gleiter', 'Hash nach Hinzufuegen: ' + await page.evaluate(() => location.hash));
  check((await page.locator('.pl-hinweis').innerText()).includes('Longchair'), 'Hinweis Longchair nicht am Ende');

  await page.locator('.pl-row__item').nth(3).locator('.pl-row__btn--x').click();
  await page.locator('.sr-qual', { hasText: 'GLORY' }).click();
  await page.locator('.sr-swatch[aria-label="Thyme 206"]').click();
  await page.locator('.sr-chip', { hasText: 'Ohne Rahmen' }).click();
  await page.waitForTimeout(600);
  check(await page.evaluate(() => location.hash) === '#modena/al,o,lr/glory/thyme-206/ohne/gleiter', 'Hash nach Stoff/Rahmen');
  const href = await page.locator('.pl-actions a.btn').getAttribute('href');
  check(href.includes('&nachricht='), 'Anfrage-Link vorbereitet');
  const nachricht = decodeURIComponent(href.split('nachricht=')[1]);
  check(nachricht.includes('GLORY · Thyme 206') && nachricht.includes('309 × 170 cm'), 'Nachricht enthaelt Bezug und Mass');

  if (shots) await page.screenshot({ path: shots + '/planer-desktop.png', fullPage: false });

  /* Leere Planung */
  await page.goto(BASE + 'index.html#modena//rebel/onyx-169/rahmen/gleiter', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  check(await page.locator('.pl-row__leer').count() === 1, 'Leere Reihe zeigt Hinweis');
  check(await page.locator('.pl-actions a.btn').getAttribute('aria-disabled') === 'true', 'Anfrage inaktiv bei leerer Planung');

  /* Blickwinkel */
  await page.locator('.pl-blick__btn[data-blick="oben"]').click();
  await page.waitForTimeout(700);
  check(await page.locator('.pl-blick__btn[data-blick="oben"]').getAttribute('aria-pressed') === 'true', 'Blick Draufsicht aktiv');

  check(href.startsWith('https://timkleinegesse.github.io/mywebsite/kontakt.html?anliegen=planung'), 'Anfrage geht an das Kontaktformular der Website');

  /* Englisch */
  await page.goto(BASE + 'en/index.html#modena/al,o,ar/rhythm/blush-92/rahmen/metall', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  check((await page.locator('.pl-row__name').first().innerText()) === 'Single seat, armrest left', 'EN: Elementname uebersetzt');
  check(await page.locator('#planer canvas').count() === 1, 'EN: Canvas vorhanden');
  if (shots) await page.screenshot({ path: shots + '/planer-en.png' });

  /* Mobil */
  const mobil = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await mobil.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  await mobil.waitForTimeout(800);
  check(await mobil.locator('#planer canvas').count() === 1, 'Mobil: Canvas vorhanden');
  if (shots) await mobil.screenshot({ path: shots + '/planer-mobil.png', fullPage: true });

  check(konsole.length === 0, 'Keine Konsolenfehler' + (konsole.length ? ': ' + konsole.join(' | ') : ''));
} finally {
  await browser.close();
  server.kill();
}
if (fehler.length) { console.log('\n' + fehler.length + ' Fehler'); process.exit(1); }
console.log('\nalle Pruefungen bestanden');
