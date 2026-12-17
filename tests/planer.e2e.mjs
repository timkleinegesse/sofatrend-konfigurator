/* Rauchtest fuer den 3D-Konfigurator: node tests/planer.e2e.mjs [screenshot-ordner]
   Playwright muss aufloesbar sein (npm i -D playwright) oder per
   PLAYWRIGHT_PFAD=/pfad/zu/node_modules/playwright angegeben werden.
   Startet einen lokalen Server auf dem Repository, prueft Startseite,
   Arbeitsbereich, Hash und Anfrage-Link; Screenshots optional. */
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
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
  const konsole = [];
  page.on('console', m => { if (m.type() === 'error') konsole.push(m.text()); });
  page.on('pageerror', e => konsole.push(String(e)));

  /* Startseite */
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  check(await page.locator('.vorlage').count() === 6, 'Startseite zeigt 6 Vorlagen');
  check(await page.locator('#fortsetzen').isHidden(), 'Fortsetzen-Hinweis anfangs verborgen');
  check((await page.locator('.vorlage').first().getAttribute('href')).startsWith('konfigurator.html#modena/'), 'Vorlage verlinkt in den Konfigurator');
  if (shots) await page.screenshot({ path: shots + '/start-desktop.png', fullPage: true });

  /* Arbeitsbereich */
  await page.goto(BASE + 'konfigurator.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  check(await page.locator('#planer canvas').count() === 1, 'Canvas vorhanden');
  check(await page.locator('.kf-step.is-active').innerText() !== '', 'Schritt-Reiter aktiv');
  check(await page.locator('.pl-row__item').count() === 3, 'Standardplanung hat 3 Elemente');
  check((await page.locator('.kf-bar__mass').innerText()) === '350 × 160 × 77 cm', 'Leiste zeigt Gesamtmass 350 x 160 x 77');

  await page.locator('.kf-tile').nth(6).click();  // Mittelelement (nach 6 Armlehnelementen)
  check(await page.locator('.pl-row__item').count() === 4, 'Element hinzugefuegt');
  check(await page.evaluate(() => location.hash) === '#modena/al1,m,lr1,m/rebel/onyx-169', 'Hash nach Hinzufuegen');
  check((await page.locator('.pl-hinweis').textContent()).includes('Longchair'), 'Hinweis Longchair nicht am Ende');
  await page.locator('.pl-row__item').nth(3).locator('.pl-row__btn--x').click();

  await page.locator('.kf-switch').click();
  await page.waitForTimeout(400);
  check(await page.locator('.pl-label').count() >= 3, 'Abmessungen eingeblendet (' + await page.locator('.pl-label').count() + ' Labels)');
  check((await page.locator('.pl-label').allInnerTexts()).includes('77 cm'), 'Masslinie Hoehe 77 cm');
  if (shots) await page.screenshot({ path: shots + '/konfigurator-elemente.png' });

  await page.locator('.kf-weiter').first().click();
  check(await page.locator('.kf-step.is-active').getAttribute('data-step') === 'bezug', 'Weiter fuehrt zu Schritt 2');
  await page.locator('.kf-card', { hasText: 'GLORY' }).click();
  await page.locator('.sr-swatch[aria-label="Thyme 206"]').click();
  await page.waitForTimeout(600);
  check(await page.evaluate(() => location.hash) === '#modena/al1,m,lr1/glory/thyme-206', 'Hash nach Stoff');
  check(await page.locator('.kf-step').count() === 3, 'Drei Schritte (keine Ausfuehrung mehr)');
  if (shots) await page.screenshot({ path: shots + '/konfigurator-bezug.png' });

  await page.locator('.kf-weiter').nth(1).click();
  check(await page.locator('.kf-step.is-active').getAttribute('data-step') === 'uebersicht', 'Weiter fuehrt zur Uebersicht');
  check((await page.locator('.kf-plan .sr-info__name').innerText()).includes('350 × 160 × 77 cm'), 'Uebersicht zeigt Gesamtmass mit Hoehe');
  check((await page.locator('.kf-plan').innerText()).includes('Metallfuß schwarz'), 'Uebersicht nennt den Metallfuss');
  check(await page.locator('.kf-aktionen .kf-bar__btn', { hasText: 'Konfiguration teilen' }).count() === 1, 'Teilen-Button steht in der Uebersicht');
  check(await page.locator('.kf-bar .kf-bar__btn').count() === 0, 'Leiste enthaelt nur Mass und Anfrage');
  const href = await page.locator('.kf-bar__cta').getAttribute('href');
  check(href.startsWith('https://timkleinegesse.github.io/mywebsite/kontakt.html?anliegen=planung&nachricht='), 'Anfrage geht an das Kontaktformular der Website');
  const nachricht = decodeURIComponent(href.split('nachricht=')[1]);
  check(nachricht.includes('GLORY · Thyme 206') && nachricht.includes('350 × 160 × 77 cm'), 'Nachricht enthaelt Bezug und Mass');
  check(await page.evaluate(k => localStorage.getItem(k), 'sofatrend-konfigurator-letzte') === 'modena/al1,m,lr1/glory/thyme-206', 'Letzte Konfiguration gespeichert');

  /* Startseite bietet Fortsetzen an */
  await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
  check(await page.locator('#fortsetzen').isVisible(), 'Fortsetzen-Hinweis nach Konfiguration sichtbar');
  check((await page.locator('#fortsetzen a').getAttribute('href')).endsWith('#modena/al1,m,lr1/glory/thyme-206'), 'Fortsetzen-Link traegt letzten Zustand');

  /* Leere Planung */
  await page.goto(BASE + 'konfigurator.html#modena//rebel/onyx-169', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  check(await page.locator('.pl-row__leer').count() === 1, 'Leere Reihe zeigt Hinweis');
  check(await page.locator('.kf-bar__cta').getAttribute('aria-disabled') === 'true', 'Anfrage inaktiv bei leerer Planung');

  /* Blickwinkel */
  await page.locator('.kf-seg__btn[data-blick="oben"]').click();
  await page.waitForTimeout(700);
  check(await page.locator('.kf-seg__btn[data-blick="oben"]').getAttribute('aria-pressed') === 'true', 'Blick Draufsicht aktiv');
  await page.locator('.kf-seg__btn[data-blick="nah"]').click();
  await page.waitForTimeout(700);
  check(await page.locator('.kf-seg__btn[data-blick="nah"]').getAttribute('aria-pressed') === 'true', 'Blick Nahansicht aktiv');

  /* Grosses Musterfoto im Bezug-Schritt */
  await page.locator('#kf-tab-bezug').click();
  await page.waitForTimeout(300);
  const stoffSrc = await page.locator('.kf-stoffbild img').getAttribute('src');
  check(/stoffe\/[a-z0-9-]+-gross\.webp$/.test(stoffSrc || ''), 'Bezug: grosses Musterfoto der gewaehlten Farbe (' + stoffSrc + ')');

  /* Englisch */
  await page.goto(BASE + 'en/konfigurator.html#modena/al,o,ar/rhythm/blush-92/rahmen/metall', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  check((await page.locator('.pl-row__name').first().innerText()) === 'Armrest left S', 'EN: Elementname uebersetzt (alter Link al,o,ar umgeschrieben)');
  check(await page.locator('#planer canvas').count() === 1, 'EN: Canvas vorhanden');
  await page.goto(BASE + 'en/index.html', { waitUntil: 'networkidle' });
  check(await page.locator('.vorlage').count() === 6, 'EN: Startseite zeigt 6 Vorlagen');

  /* Mobil */
  const mobil = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await mobil.goto(BASE + 'konfigurator.html', { waitUntil: 'networkidle' });
  await mobil.waitForTimeout(800);
  check(await mobil.locator('#planer canvas').count() === 1, 'Mobil: Canvas vorhanden');
  const barBox = await mobil.locator('.kf-bar').boundingBox();
  check(barBox && barBox.height < 80, 'Mobil: Leiste einzeilig (' + Math.round(barBox ? barBox.height : 0) + 'px)');
  if (shots) { await mobil.screenshot({ path: shots + '/konfigurator-mobil.png', fullPage: true }); await mobil.goto(BASE + 'index.html', { waitUntil: 'networkidle' }); await mobil.screenshot({ path: shots + '/start-mobil.png', fullPage: true }); }

  check(konsole.length === 0, 'Keine Konsolenfehler' + (konsole.length ? ': ' + konsole.slice(0, 3).join(' | ') : ''));
} finally {
  await browser.close();
  server.kill();
}
if (fehler.length) { console.log('\n' + fehler.length + ' Fehler'); process.exit(1); }
console.log('\nalle Pruefungen bestanden');
