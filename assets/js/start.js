/* Startseite: Vorlagen rendern, letzte Konfiguration anbieten */
import { parseHash, anordnung, stoffZuZustand } from './planer-modell.js';
const SPEICHER_SCHLUESSEL = 'sofatrend-konfigurator-letzte';
const EN_AKTIV = document.documentElement.lang === 'en';
const STOFFE = window.SOFATREND_STOFFE || [];
const DATEN = window.SOFATREND_PLANER || {};
const KONF = 'konfigurator.html';

function beschreibung(hash) {
  const z = parseHash(hash, DATEN, STOFFE);
  const a = anordnung(z, DATEN);
  const { stoff, farbe } = stoffZuZustand(z, STOFFE);
  return { z, mass: a.gesamtBreite ? a.gesamtBreite + ' × ' + a.gesamtTiefe + ' cm' : '', bezug: stoff.name + ' · ' + farbe, n: z.elemente.length };
}

const grid = document.getElementById('vorlagen');
if (grid) {
  (window.SOFATREND_VORLAGEN || []).forEach(v => {
    const b = beschreibung(v.hash);
    const a = document.createElement('a');
    a.className = 'vorlage';
    a.href = KONF + '#' + v.hash;
    const img = document.createElement('img');
    img.src = (EN_AKTIV ? '../' : '') + 'assets/img/vorlagen/' + v.bild;
    img.alt = DATEN[b.z.modell].name + ', ' + (EN_AKTIV ? v.en : v.name);
    img.width = 640; img.height = 480; img.loading = 'lazy';
    const txt = document.createElement('span');
    txt.className = 'vorlage__text';
    txt.innerHTML = '<strong>' + DATEN[b.z.modell].name + '</strong><span>' + (EN_AKTIV ? v.en : v.name) + ' · ' + b.mass + '</span><span class="vorlage__bezug">' + b.bezug + '</span>';
    a.append(img, txt);
    grid.appendChild(a);
  });
}

const fort = document.getElementById('fortsetzen');
if (fort) {
  let letzte = null;
  try { letzte = localStorage.getItem(SPEICHER_SCHLUESSEL); } catch (e) { /* kein Speicher */ }
  if (letzte) {
    const b = beschreibung(letzte);
    if (b.n) {
      fort.hidden = false;
      fort.querySelector('[data-fortsetzen-text]').textContent = DATEN[b.z.modell].name + ' · ' + b.mass + ' · ' + b.bezug;
      fort.querySelector('a').href = KONF + '#' + letzte;
    }
  }
}
