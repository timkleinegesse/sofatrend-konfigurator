/* ==========================================================================
   sofatrend - Planer: Bedienoberflaeche.
   Ziel-Element: <div id="planer"></div>. Zustand im Hash (siehe planer-modell.js).
   Braucht window.SOFATREND_STOFFE (stoffe.js) und window.SOFATREND_PLANER (planer.js).
   ========================================================================== */

import { parseHash, serialisiere, anordnung, stoffBild, stoffZuZustand, farbSlug, qSlug }
  from './planer-modell.js';
import { erzeugeSzene } from './planer-szene.js';

const EN = {
  'Modell': 'Model', 'Zur Modellseite': 'To the model page',
  'Elemente': 'Elements', 'Hinzufügen': 'Add', 'Ihre Reihe': 'Your row',
  'Noch keine Elemente. Fügen Sie oben Elemente hinzu.': 'No elements yet. Add elements above.',
  'Nach links': 'Move left', 'Nach rechts': 'Move right', 'Entfernen': 'Remove',
  'Bezug': 'Cover', 'Qualität': 'Quality', 'Farbe': 'Colour', ' Farben': ' colours',
  'Ausführung': 'Finish', 'Sichtholzrahmen': 'Visible wood frame', 'Ohne Rahmen': 'Without frame',
  'Fuß': 'Foot', 'Blick': 'View', 'Perspektive': 'Perspective', 'Front': 'Front', 'Draufsicht': 'Top view',
  'Planung': 'Plan', 'Gesamtmaß': 'Overall size', 'Hinweis': 'Note',
  'Planung anfragen': 'Request this plan', 'Link kopieren': 'Copy link', 'Link kopiert': 'Link copied',
  'Keine Elemente': 'No elements',
  'Darstellung zur Orientierung: Maße gerundet, Stoffe changieren und weichen chargenbedingt ab – verbindlich sind Originalmuster und Typenliste.':
    'For orientation only: dimensions rounded, fabrics shimmer and vary between batches – the original sample and the type list are binding.',
  'Für die 3D-Ansicht wird WebGL benötigt. Bitte einen aktuellen Browser verwenden.':
    '3D view requires WebGL. Please use a current browser.',
  'Drehen mit Maus oder Finger, Zoom mit Rad oder zwei Fingern.': 'Rotate with mouse or finger, zoom with wheel or two fingers.',
  'Longchair rechts gehört an das rechte Ende.': 'The right-hand longchair belongs at the right end.',
  'Armlehne links steht nicht am linken Ende.': 'The left armrest is not at the left end.',
  'Armlehne rechts steht nicht am rechten Ende.': 'The right armrest is not at the right end.',
  '1-Sitzer mit Armlehne links': 'Single seat, armrest left', '1-Sitzer mit Armlehne rechts': 'Single seat, armrest right',
  '1-Sitzer ohne Armlehne': 'Single seat without armrest', 'Longchair rechts': 'Longchair right',
  'Gleiter, versenkt': 'Recessed glides', 'Metallfuß schwarz': 'Black metal foot',
  'Planungsanfrage': 'Planning request', 'Gesamtmaß ca.': 'Overall size approx.', 'Link': 'Link',
  'Ausführung:': 'Finish:', 'Bezug:': 'Cover:', 'Elemente:': 'Elements:'
};
const EN_AKTIV = document.documentElement.lang === 'en';
/* Kontaktformular der sofatrend-Website (nimmt anliegen=planung und nachricht entgegen) */
const KONTAKT_URL = 'https://timkleinegesse.github.io/mywebsite/' + (EN_AKTIV ? 'en/' : '') + 'kontakt.html';
const T = s => (EN_AKTIV && EN[s]) || s;

const ASSETS = (() => {
  const l = document.querySelector('link[rel="stylesheet"][href*="planer.css"]');
  return l ? l.getAttribute('href').split('assets/')[0] : '';
})();

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function button(cls, text, label) {
  const b = el('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  return b;
}
function gruppe(titel) {
  const g = el('div', 'sr-group pl-group');
  g.appendChild(el('h2', 'sr-group__title', titel));
  return g;
}
const cm = n => Math.round(n) + ' cm';

export function init() {
  const root = document.getElementById('planer');
  if (!root) return;
  const STOFFE = window.SOFATREND_STOFFE || [];
  const DATEN = window.SOFATREND_PLANER || {};
  if (!STOFFE.length || !Object.keys(DATEN).length) return;

  let z = parseHash(location.hash, DATEN, STOFFE);
  const modell = () => DATEN[z.modell];

  /* ---------------------------------------------------------- Aufbau */
  root.className = 'sr pl';
  const stage = el('div', 'sr-stage pl-stage');
  const view = el('div', 'pl-view');
  view.setAttribute('role', 'img');
  stage.appendChild(view);

  const blickRow = el('div', 'pl-blick');
  blickRow.appendChild(el('span', 'pl-blick__label', T('Blick')));
  const blickBtns = [['perspektive', 'Perspektive'], ['front', 'Front'], ['oben', 'Draufsicht']].map(([k, n]) => {
    const b = button('sr-chip pl-blick__btn', T(n));
    b.dataset.blick = k;
    b.addEventListener('click', () => { szene && szene.blick(k, true); setzeBlick(k); });
    blickRow.appendChild(b);
    return b;
  });
  const hinweisZeile = el('p', 'sr-hint', T('Drehen mit Maus oder Finger, Zoom mit Rad oder zwei Fingern.'));
  stage.appendChild(blickRow);
  stage.appendChild(hinweisZeile);

  /* Uebersicht */
  const info = el('div', 'sr-info pl-info');
  const rowPlan = el('div', 'sr-info__row');
  rowPlan.appendChild(el('p', 'sr-info__label', T('Planung')));
  const planText = el('div', 'pl-plan');
  rowPlan.appendChild(planText);
  info.appendChild(rowPlan);
  const rowAct = el('div', 'sr-info__row pl-actions');
  const anfrage = el('a', 'btn', T('Planung anfragen'));
  const kopieren = button('sr-link', T('Link kopieren'));
  const kopiertStatus = el('span', 'pl-status');
  kopiertStatus.setAttribute('role', 'status');
  kopiertStatus.setAttribute('aria-live', 'polite');
  rowAct.appendChild(anfrage);
  const act = el('div', 'sr-info__actions');
  act.appendChild(kopieren);
  act.appendChild(kopiertStatus);
  rowAct.appendChild(act);
  info.appendChild(rowAct);
  stage.appendChild(info);
  stage.appendChild(el('p', 'sr-hint', T('Darstellung zur Orientierung: Maße gerundet, Stoffe changieren und weichen chargenbedingt ab – verbindlich sind Originalmuster und Typenliste.')));

  /* Panel */
  const panel = el('div', 'sr-panel pl-panel');

  const gM = gruppe(T('Modell'));
  const mRow = el('div', 'pl-modell');
  mRow.appendChild(el('span', 'pl-modell__name', modell().name));
  const mLink = el('a', 'sr-link', T('Zur Modellseite'));
  mLink.href = modell().seite;
  mRow.appendChild(mLink);
  gM.appendChild(mRow);
  panel.appendChild(gM);

  const gE = gruppe(T('Elemente'));
  const kacheln = el('div', 'pl-tiles');
  modell().reihenfolge.forEach(k => {
    const e = modell().elemente[k];
    const b = button('pl-tile');
    b.appendChild(el('span', 'pl-tile__name', T(e.name)));
    b.appendChild(el('span', 'pl-tile__mass', e.breite + ' × ' + e.tiefe + ' cm'));
    b.appendChild(el('span', 'pl-tile__add', '+ ' + T('Hinzufügen')));
    b.addEventListener('click', () => { z.elemente.push(k); render(true); });
    kacheln.appendChild(b);
  });
  gE.appendChild(kacheln);
  gE.appendChild(el('h3', 'pl-sub', T('Ihre Reihe')));
  const reihe = el('ol', 'pl-row');
  gE.appendChild(reihe);
  panel.appendChild(gE);

  const gQ = gruppe(T('Qualität'));
  const qGrid = el('div', 'sr-quals');
  const qBtns = STOFFE.map(s => {
    const b = button('sr-qual', s.name);
    b.addEventListener('click', () => {
      z.qualitaet = qSlug(s);
      z.farbe = farbSlug(s.farben[0]);
      render(true);
    });
    qGrid.appendChild(b);
    return b;
  });
  gQ.appendChild(qGrid);
  panel.appendChild(gQ);

  const gF = gruppe(T('Farbe'));
  const farbTitel = gF.querySelector('.sr-group__title');
  const farben = el('div', 'sr-swatches');
  gF.appendChild(farben);
  panel.appendChild(gF);

  const gA = gruppe(T('Ausführung'));
  const rahmenChips = el('div', 'sr-chips');
  const rahmenBtns = [[true, 'Sichtholzrahmen'], [false, 'Ohne Rahmen']].map(([v, n]) => {
    const b = button('sr-chip', T(n));
    b.addEventListener('click', () => { z.rahmen = v; render(true); });
    rahmenChips.appendChild(b);
    return b;
  });
  gA.appendChild(rahmenChips);
  gA.appendChild(el('h3', 'pl-sub', T('Fuß')));
  const fussChips = el('div', 'sr-chips');
  const fussBtns = modell().fuesse.map(f => {
    const b = button('sr-chip');
    const dot = el('span', 'sr-chip__dot');
    dot.style.background = f.farbe;
    dot.setAttribute('aria-hidden', 'true');
    b.appendChild(dot);
    b.appendChild(document.createTextNode(T(f.name)));
    b.addEventListener('click', () => { z.fuss = f.slug; render(true); });
    fussChips.appendChild(b);
    return b;
  });
  gA.appendChild(fussChips);
  panel.appendChild(gA);

  root.appendChild(stage);
  root.appendChild(panel);

  /* ------------------------------------------------------------ Szene */
  const szene = erzeugeSzene(view, { animation: !matchMedia('(prefers-reduced-motion: reduce)').matches });
  if (!szene) {
    view.appendChild(el('p', 'callout pl-nowebgl', T('Für die 3D-Ansicht wird WebGL benötigt. Bitte einen aktuellen Browser verwenden.')));
    blickRow.hidden = true;
    hinweisZeile.hidden = true;
  }
  let blickAktiv = 'perspektive';
  function setzeBlick(k) {
    blickAktiv = k;
    blickBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.blick === k)));
  }
  setzeBlick('perspektive');

  /* -------------------------------------------------------------- Hash */
  let hashSchreiben = false;
  function hashSpiegeln() {
    const h = '#' + serialisiere(z);
    if (location.hash === h) return;
    hashSchreiben = true;
    history.replaceState(null, '', h);
    setTimeout(() => { hashSchreiben = false; }, 0);
  }
  window.addEventListener('hashchange', () => {
    if (hashSchreiben) return;
    z = parseHash(location.hash, DATEN, STOFFE);
    render(false);
  });

  /* ------------------------------------------------------------ Render */
  function planungsText(a, stoff, farbe) {
    const m = modell();
    const fuss = m.fuesse.find(f => f.slug === z.fuss) || m.fuesse[0];
    const zaehl = {};
    z.elemente.forEach(k => { zaehl[k] = (zaehl[k] || 0) + 1; });
    const liste = Object.keys(zaehl).map(k => zaehl[k] + ' × ' + T(m.elemente[k].name));
    return {
      liste,
      mass: a.gesamtBreite ? a.gesamtBreite + ' × ' + a.gesamtTiefe + ' cm' : '',
      bezug: stoff.name + ' · ' + farbe,
      ausfuehrung: (z.rahmen ? T('Sichtholzrahmen') : T('Ohne Rahmen')) + ', ' + T(fuss.name),
      fuss
    };
  }

  function render(nachAuswahl) {
    const m = modell();
    const a = anordnung(z, DATEN);
    const { stoff, farbe } = stoffZuZustand(z, STOFFE);

    /* Reihe */
    reihe.textContent = '';
    if (!z.elemente.length) {
      const li = el('li', 'pl-row__leer', T('Noch keine Elemente. Fügen Sie oben Elemente hinzu.'));
      reihe.appendChild(li);
    }
    z.elemente.forEach((k, i) => {
      const e = m.elemente[k];
      const li = el('li', 'pl-row__item');
      li.appendChild(el('span', 'pl-row__num', String(i + 1)));
      li.appendChild(el('span', 'pl-row__name', T(e.name)));
      const ctl = el('span', 'pl-row__ctl');
      const links = button('pl-row__btn', '‹', T('Nach links'));
      links.disabled = i === 0;
      links.addEventListener('click', () => { [z.elemente[i - 1], z.elemente[i]] = [z.elemente[i], z.elemente[i - 1]]; render(true); });
      const rechts = button('pl-row__btn', '›', T('Nach rechts'));
      rechts.disabled = i === z.elemente.length - 1;
      rechts.addEventListener('click', () => { [z.elemente[i + 1], z.elemente[i]] = [z.elemente[i], z.elemente[i + 1]]; render(true); });
      const weg = button('pl-row__btn pl-row__btn--x', '×', T('Entfernen'));
      weg.addEventListener('click', () => { z.elemente.splice(i, 1); render(true); });
      ctl.append(links, rechts, weg);
      li.appendChild(ctl);
      reihe.appendChild(li);
    });

    /* Qualitaet + Farben */
    qBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(qSlug(STOFFE[i]) === z.qualitaet)));
    farbTitel.textContent = T('Farbe') + ' · ' + stoff.name + ' · ' + stoff.farben.length + T(' Farben');
    farben.textContent = '';
    stoff.farben.forEach(f => {
      const b = button('sr-swatch');
      b.setAttribute('aria-label', f);
      b.title = f;
      b.setAttribute('aria-pressed', String(farbSlug(f) === z.farbe));
      const img = document.createElement('img');
      img.src = ASSETS + stoffBild(stoff, f, false);
      img.alt = '';
      img.width = 64; img.height = 64;
      img.loading = 'lazy';
      img.decoding = 'async';
      b.appendChild(img);
      b.addEventListener('click', () => { z.farbe = farbSlug(f); render(true); });
      farben.appendChild(b);
    });

    /* Ausfuehrung */
    rahmenBtns[0].setAttribute('aria-pressed', String(z.rahmen));
    rahmenBtns[1].setAttribute('aria-pressed', String(!z.rahmen));
    fussBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(m.fuesse[i].slug === z.fuss)));

    /* Uebersicht */
    const p = planungsText(a, stoff, farbe);
    planText.textContent = '';
    const name = el('p', 'sr-info__name', m.name + (p.mass ? ' · ' + p.mass : ''));
    planText.appendChild(name);
    const dl = el('dl', 'pl-dl');
    const zeile = (k, v) => { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); };
    zeile(T('Elemente:'), p.liste.length ? p.liste.join(', ') : T('Keine Elemente'));
    zeile(T('Bezug:'), p.bezug);
    zeile(T('Ausführung:'), p.ausfuehrung);
    planText.appendChild(dl);
    if (a.hinweise.length) {
      const h = el('p', 'pl-hinweis');
      h.textContent = T('Hinweis') + ': ' + a.hinweise.map(T).join(' ');
      planText.appendChild(h);
    }

    /* Anfrage-Link */
    const seite = location.href.replace(/#.*$/, '') + '#' + serialisiere(z);
    const nachricht = [
      T('Planungsanfrage') + ' ' + m.name,
      T('Elemente:') + ' ' + (p.liste.length ? p.liste.join(', ') : T('Keine Elemente')),
      p.mass ? T('Gesamtmaß ca.') + ' ' + p.mass : '',
      T('Bezug:') + ' ' + p.bezug,
      T('Ausführung:') + ' ' + p.ausfuehrung,
      T('Link') + ': ' + seite
    ].filter(Boolean).join('\n');
    anfrage.href = KONTAKT_URL + '?anliegen=planung&nachricht=' + encodeURIComponent(nachricht);
    anfrage.setAttribute('aria-disabled', String(!z.elemente.length));
    anfrage.classList.toggle('btn--inaktiv', !z.elemente.length);

    view.setAttribute('aria-label', m.name + ', ' + (p.liste.join(', ') || T('Keine Elemente')) + ', ' + p.bezug);

    if (szene) szene.setze(a, z, DATEN, ASSETS + stoffBild(stoff, farbe, false));
    if (nachAuswahl) hashSpiegeln();
  }

  kopieren.addEventListener('click', () => {
    hashSpiegeln();
    const url = location.href;
    const fertig = () => { kopiertStatus.textContent = T('Link kopiert'); setTimeout(() => { kopiertStatus.textContent = ''; }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(fertig, () => { window.prompt(T('Link'), url); });
    } else {
      window.prompt(T('Link'), url);
    }
  });
  anfrage.addEventListener('click', e => { if (!z.elemente.length) e.preventDefault(); });

  render(false);
}

init();
