/* ==========================================================================
   sofatrend - Konfigurator: Bedienoberflaeche (Arbeitsbereich).
   Ziel-Element: <div id="planer"></div>. Zustand im Hash (siehe planer-modell.js).
   Braucht window.SOFATREND_STOFFE (stoffe.js) und window.SOFATREND_PLANER (planer.js).
   Aufbau: links 3D-Ansicht mit Werkzeugleiste, rechts Panel mit Schritten
   (Elemente, Bezug, Ausfuehrung, Uebersicht), unten feste Leiste.
   ========================================================================== */

import { parseHash, serialisiere, anordnung, stoffBild, stoffZuZustand, farbSlug, qSlug }
  from './planer-modell.js';
import { erzeugeSzene } from './planer-szene.js';

export const SPEICHER_SCHLUESSEL = 'sofatrend-konfigurator-letzte';

const EN = {
  'Modell': 'Model', 'Zur Modellseite': 'To the model page',
  'Elemente': 'Elements', 'Hinzufügen': 'Add', 'Ihre Reihe': 'Your row',
  'Noch keine Elemente. Fügen Sie oben Elemente hinzu.': 'No elements yet. Add elements above.',
  'Nach links': 'Move left', 'Nach rechts': 'Move right', 'Entfernen': 'Remove',
  'Bezug': 'Cover', 'Qualität': 'Quality', 'Farbe': 'Colour', ' Farben': ' colours',
  'Ausführung': 'Finish', 'Sichtholzrahmen': 'Visible wood frame', 'Ohne Rahmen': 'Without frame',
  'Umlaufende Sockelkante in Holz': 'Wooden plinth edge all round', 'Bezug bis zum Boden': 'Cover down to the floor',
  'Fuß': 'Foot', 'Blick': 'View', 'Perspektive': 'Perspective', 'Front': 'Front', 'Draufsicht': 'Top view',
  'Abmessungen': 'Dimensions', 'Übersicht': 'Summary', 'Weiter': 'Next', 'Zurück': 'Back',
  'Gesamtmaß': 'Overall size', 'Hinweis': 'Note', 'Planung anfragen': 'Request this plan',
  'Konfiguration teilen': 'Share configuration', 'Link kopiert': 'Link copied', 'Neu beginnen': 'Start over',
  'Keine Elemente': 'No elements', 'Elemente gewählt': 'elements chosen', 'Element gewählt': 'element chosen',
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
  'Ausführung:': 'Finish:', 'Bezug:': 'Cover:', 'Elemente:': 'Elements:',
  'Ihre Planung wird mit allen Angaben an das Kontaktformular übergeben. Dort ergänzen Sie Firma und Ansprechpartner.':
    'Your plan is handed over to the contact form with all details. Add company and contact person there.',
  'Ribcord (Cordstoff)': 'Ribcord (corduroy)', 'Bouclé': 'Bouclé', 'Feinbouclé': 'Fine bouclé',
  'Flachgewebe': 'Flat weave', 'Chenille-Flachgewebe': 'Chenille flat weave'
};
const EN_AKTIV = document.documentElement.lang === 'en';
const T = s => (EN_AKTIV && EN[s]) || s;
/* Kontaktformular der sofatrend-Website (nimmt anliegen=planung und nachricht entgegen) */
const KONTAKT_URL = 'https://timkleinegesse.github.io/mywebsite/' + (EN_AKTIV ? 'en/' : '') + 'kontakt.html';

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
function titel(text) { return el('h2', 'kf-title', text); }
function sub(text) { return el('h3', 'kf-sub', text); }

const SCHRITTE = [['elemente', 'Elemente'], ['bezug', 'Bezug'], ['ausfuehrung', 'Ausführung'], ['uebersicht', 'Übersicht']];

export function init() {
  const root = document.getElementById('planer');
  if (!root) return;
  const STOFFE = window.SOFATREND_STOFFE || [];
  const DATEN = window.SOFATREND_PLANER || {};
  if (!STOFFE.length || !Object.keys(DATEN).length) return;

  let z = parseHash(location.hash, DATEN, STOFFE);
  const modell = () => DATEN[z.modell];
  let schritt = 'elemente';
  let masseAn = false;

  /* ---------------------------------------------------------- Buehne */
  root.className = 'kf';
  const stage = el('div', 'kf-stage');
  const tools = el('div', 'kf-tools');
  const modellChip = el('a', 'kf-chip kf-chip--modell');
  modellChip.href = modell().seite;
  modellChip.append(el('span', 'kf-chip__label', T('Modell')), el('strong', null, modell().name));
  tools.appendChild(modellChip);

  const rechts = el('div', 'kf-tools__right');
  const blickBtns = [['perspektive', 'Perspektive'], ['front', 'Front'], ['oben', 'Draufsicht']].map(([k, n]) => {
    const b = button('kf-seg__btn', T(n));
    b.dataset.blick = k;
    b.addEventListener('click', () => { szene && szene.blick(k, true); setzeBlick(k); });
    return b;
  });
  const seg = el('div', 'kf-seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', T('Blick'));
  blickBtns.forEach(b => seg.appendChild(b));
  rechts.appendChild(seg);

  const masseWrap = el('label', 'kf-switch');
  const masseInput = document.createElement('input');
  masseInput.type = 'checkbox';
  masseInput.className = 'kf-switch__input';
  masseInput.addEventListener('change', () => { masseAn = masseInput.checked; szene && szene.setzeMasse(masseAn); });
  masseWrap.append(el('span', 'kf-switch__label', T('Abmessungen')), masseInput, el('span', 'kf-switch__knob'));
  rechts.appendChild(masseWrap);
  tools.appendChild(rechts);
  stage.appendChild(tools);

  const view = el('div', 'pl-view kf-view');
  view.setAttribute('role', 'img');
  stage.appendChild(view);
  const hinweisZeile = el('p', 'kf-hint', T('Drehen mit Maus oder Finger, Zoom mit Rad oder zwei Fingern.'));
  stage.appendChild(hinweisZeile);

  /* ----------------------------------------------------------- Panel */
  const panel = el('div', 'kf-panel');
  const tabs = el('div', 'kf-steps');
  tabs.setAttribute('role', 'tablist');
  const tabBtns = SCHRITTE.map(([k, n], i) => {
    const b = button('kf-step', '');
    b.setAttribute('role', 'tab');
    b.dataset.step = k;
    b.id = 'kf-tab-' + k;
    b.append(el('span', 'kf-step__num', String(i + 1)), el('span', 'kf-step__name', T(n)));
    b.addEventListener('click', () => zeigeSchritt(k));
    tabs.appendChild(b);
    return b;
  });
  panel.appendChild(tabs);
  const body = el('div', 'kf-body');
  panel.appendChild(body);

  const seiten = {};
  SCHRITTE.forEach(([k]) => {
    const s = el('section', 'kf-page');
    s.setAttribute('role', 'tabpanel');
    s.setAttribute('aria-labelledby', 'kf-tab-' + k);
    s.dataset.step = k;
    seiten[k] = s;
    body.appendChild(s);
  });

  function navZeile(zurueck, weiter) {
    const n = el('div', 'kf-nav');
    if (zurueck) {
      const b = button('kf-link', '‹ ' + T('Zurück'));
      b.addEventListener('click', () => zeigeSchritt(zurueck));
      n.appendChild(b);
    } else n.appendChild(el('span'));
    if (weiter) {
      const b = button('btn kf-weiter', T('Weiter') + ' ›');
      b.addEventListener('click', () => zeigeSchritt(weiter));
      n.appendChild(b);
    }
    return n;
  }

  /* Schritt 1: Elemente */
  const pE = seiten.elemente;
  pE.appendChild(titel(T('Elemente')));
  const kacheln = el('div', 'pl-tiles kf-tiles');
  modell().reihenfolge.forEach(k => {
    const e = modell().elemente[k];
    const b = button('pl-tile kf-tile');
    const sk = el('span', 'kf-tile__skizze');
    sk.appendChild(skizze(e));
    b.append(sk, el('span', 'pl-tile__name', T(e.name)), el('span', 'pl-tile__mass', e.breite + ' × ' + e.tiefe + ' cm'),
             el('span', 'pl-tile__add', '+ ' + T('Hinzufügen')));
    b.addEventListener('click', () => { z.elemente.push(k); render(true); });
    kacheln.appendChild(b);
  });
  pE.appendChild(kacheln);
  pE.appendChild(sub(T('Ihre Reihe')));
  const reihe = el('ol', 'pl-row');
  pE.appendChild(reihe);
  pE.appendChild(navZeile(null, 'bezug'));

  /* Schritt 2: Bezug */
  const pB = seiten.bezug;
  pB.appendChild(titel(T('Bezug')));
  pB.appendChild(sub(T('Qualität')));
  const qGrid = el('div', 'kf-cards');
  const qBtns = STOFFE.map(s => {
    const b = button('kf-card');
    const img = document.createElement('img');
    img.src = ASSETS + stoffBild(s, s.farben[0], false);
    img.alt = ''; img.width = 56; img.height = 56; img.loading = 'lazy';
    const txt = el('span', 'kf-card__text');
    txt.append(el('strong', null, s.name), el('span', 'kf-card__meta', (s.art ? T(s.art) + ' · ' : '') + s.farben.length + T(' Farben')));
    b.append(img, txt);
    b.addEventListener('click', () => { z.qualitaet = qSlug(s); z.farbe = farbSlug(s.farben[0]); render(true); });
    qGrid.appendChild(b);
    return b;
  });
  pB.appendChild(qGrid);
  const farbTitel = sub(T('Farbe'));
  pB.appendChild(farbTitel);
  const farben = el('div', 'sr-swatches kf-swatches');
  pB.appendChild(farben);
  pB.appendChild(navZeile('elemente', 'ausfuehrung'));

  /* Schritt 3: Ausfuehrung */
  const pA = seiten.ausfuehrung;
  pA.appendChild(titel(T('Ausführung')));
  pA.appendChild(sub(T('Sichtholzrahmen')));
  const rahmenGrid = el('div', 'kf-cards');
  const rahmenBtns = [[true, 'Sichtholzrahmen', 'Umlaufende Sockelkante in Holz'], [false, 'Ohne Rahmen', 'Bezug bis zum Boden']].map(([v, n, d]) => {
    const b = button('kf-card');
    const dot = el('span', 'kf-card__dot');
    dot.style.background = v ? modell().rahmen.farbe : '#b9b1a6';
    const txt = el('span', 'kf-card__text');
    txt.append(el('strong', null, T(n)), el('span', 'kf-card__meta', T(d)));
    b.append(dot, txt);
    b.addEventListener('click', () => { z.rahmen = v; render(true); });
    rahmenGrid.appendChild(b);
    return b;
  });
  pA.appendChild(rahmenGrid);
  pA.appendChild(sub(T('Fuß')));
  const fussGrid = el('div', 'kf-cards');
  const fussBtns = modell().fuesse.map(f => {
    const b = button('kf-card');
    const dot = el('span', 'kf-card__dot');
    dot.style.background = f.farbe;
    const txt = el('span', 'kf-card__text');
    txt.append(el('strong', null, T(f.name)), el('span', 'kf-card__meta', f.hoehe + ' cm'));
    b.append(dot, txt);
    b.addEventListener('click', () => { z.fuss = f.slug; render(true); });
    fussGrid.appendChild(b);
    return b;
  });
  pA.appendChild(fussGrid);
  pA.appendChild(navZeile('bezug', 'uebersicht'));

  /* Schritt 4: Uebersicht */
  const pU = seiten.uebersicht;
  pU.appendChild(titel(T('Übersicht')));
  const planText = el('div', 'pl-plan kf-plan');
  pU.appendChild(planText);
  pU.appendChild(el('p', 'kf-note', T('Ihre Planung wird mit allen Angaben an das Kontaktformular übergeben. Dort ergänzen Sie Firma und Ansprechpartner.')));
  pU.appendChild(el('p', 'kf-note kf-note--klein', T('Darstellung zur Orientierung: Maße gerundet, Stoffe changieren und weichen chargenbedingt ab – verbindlich sind Originalmuster und Typenliste.')));
  const aktionen = el('div', 'kf-aktionen');
  const teilen = button('kf-bar__btn', T('Konfiguration teilen'));
  const neu = button('kf-bar__btn kf-bar__btn--ghost', T('Neu beginnen'));
  const kopiertStatus = el('span', 'pl-status');
  kopiertStatus.setAttribute('role', 'status');
  kopiertStatus.setAttribute('aria-live', 'polite');
  aktionen.append(teilen, neu, kopiertStatus);
  pU.appendChild(aktionen);
  pU.appendChild(navZeile('ausfuehrung', null));

  /* ------------------------------------------------------- Fussleiste */
  const bar = el('div', 'kf-bar');
  const barMitte = el('div', 'kf-bar__info');
  const barMass = el('strong', 'kf-bar__mass');
  const barMeta = el('span', 'kf-bar__meta');
  barMitte.append(barMass, barMeta);
  const anfrage = el('a', 'btn kf-bar__cta', T('Planung anfragen'));
  bar.append(barMitte, anfrage);

  root.append(stage, panel, bar);

  /* ------------------------------------------------------------ Szene */
  const szene = erzeugeSzene(view, { animation: !matchMedia('(prefers-reduced-motion: reduce)').matches });
  if (!szene) {
    view.appendChild(el('p', 'callout pl-nowebgl', T('Für die 3D-Ansicht wird WebGL benötigt. Bitte einen aktuellen Browser verwenden.')));
    rechts.hidden = true;
    hinweisZeile.hidden = true;
  }
  function setzeBlick(k) {
    blickBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.blick === k)));
  }
  setzeBlick('perspektive');

  function zeigeSchritt(k) {
    schritt = k;
    tabBtns.forEach(b => {
      const aktiv = b.dataset.step === k;
      b.setAttribute('aria-selected', String(aktiv));
      b.classList.toggle('is-active', aktiv);
    });
    SCHRITTE.forEach(([s]) => { seiten[s].hidden = s !== k; });
    body.scrollTop = 0;
  }

  /* -------------------------------------------------------------- Hash */
  let hashSchreiben = false;
  function hashSpiegeln() {
    const h = '#' + serialisiere(z);
    if (location.hash !== h) {
      hashSchreiben = true;
      history.replaceState(null, '', h);
      setTimeout(() => { hashSchreiben = false; }, 0);
    }
    try { localStorage.setItem(SPEICHER_SCHLUESSEL, serialisiere(z)); } catch (e) { /* privater Modus */ }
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
      ausfuehrung: (z.rahmen ? T('Sichtholzrahmen') : T('Ohne Rahmen')) + ', ' + T(fuss.name)
    };
  }

  function render(nachAuswahl) {
    const m = modell();
    const a = anordnung(z, DATEN);
    const { stoff, farbe } = stoffZuZustand(z, STOFFE);

    /* Reihe */
    reihe.textContent = '';
    if (!z.elemente.length) reihe.appendChild(el('li', 'pl-row__leer', T('Noch keine Elemente. Fügen Sie oben Elemente hinzu.')));
    z.elemente.forEach((k, i) => {
      const e = m.elemente[k];
      const li = el('li', 'pl-row__item');
      li.append(el('span', 'pl-row__num', String(i + 1)), el('span', 'pl-row__name', T(e.name)));
      const ctl = el('span', 'pl-row__ctl');
      const links = button('pl-row__btn', '‹', T('Nach links'));
      links.disabled = i === 0;
      links.addEventListener('click', () => { [z.elemente[i - 1], z.elemente[i]] = [z.elemente[i], z.elemente[i - 1]]; render(true); });
      const rechtsB = button('pl-row__btn', '›', T('Nach rechts'));
      rechtsB.disabled = i === z.elemente.length - 1;
      rechtsB.addEventListener('click', () => { [z.elemente[i + 1], z.elemente[i]] = [z.elemente[i], z.elemente[i + 1]]; render(true); });
      const weg = button('pl-row__btn pl-row__btn--x', '×', T('Entfernen'));
      weg.addEventListener('click', () => { z.elemente.splice(i, 1); render(true); });
      ctl.append(links, rechtsB, weg);
      li.appendChild(ctl);
      reihe.appendChild(li);
    });

    /* Bezug */
    qBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(qSlug(STOFFE[i]) === z.qualitaet)));
    farbTitel.textContent = T('Farbe') + ' · ' + stoff.name + ' · ' + farbe;
    farben.textContent = '';
    stoff.farben.forEach(f => {
      const b = button('sr-swatch');
      b.setAttribute('aria-label', f);
      b.title = f;
      b.setAttribute('aria-pressed', String(farbSlug(f) === z.farbe));
      const img = document.createElement('img');
      img.src = ASSETS + stoffBild(stoff, f, false);
      img.alt = ''; img.width = 64; img.height = 64; img.loading = 'lazy'; img.decoding = 'async';
      b.appendChild(img);
      b.addEventListener('click', () => { z.farbe = farbSlug(f); render(true); });
      farben.appendChild(b);
    });

    /* Ausfuehrung */
    rahmenBtns[0].setAttribute('aria-pressed', String(z.rahmen));
    rahmenBtns[1].setAttribute('aria-pressed', String(!z.rahmen));
    fussBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(m.fuesse[i].slug === z.fuss)));

    /* Uebersicht + Leiste */
    const p = planungsText(a, stoff, farbe);
    planText.textContent = '';
    planText.appendChild(el('p', 'sr-info__name', m.name + (p.mass ? ' · ' + p.mass : '')));
    const dl = el('dl', 'pl-dl');
    const zeile = (k, v) => { dl.append(el('dt', null, k), el('dd', null, v)); };
    zeile(T('Elemente:'), p.liste.length ? p.liste.join(', ') : T('Keine Elemente'));
    zeile(T('Bezug:'), p.bezug);
    zeile(T('Ausführung:'), p.ausfuehrung);
    planText.appendChild(dl);
    if (a.hinweise.length) planText.appendChild(el('p', 'pl-hinweis', T('Hinweis') + ': ' + a.hinweise.map(T).join(' ')));

    barMass.textContent = p.mass || T('Keine Elemente');
    barMeta.textContent = z.elemente.length
      ? z.elemente.length + ' ' + T(z.elemente.length === 1 ? 'Element gewählt' : 'Elemente gewählt') + ' · ' + p.bezug
      : '';
    tabBtns[0].classList.toggle('is-warn', !z.elemente.length);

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

  teilen.addEventListener('click', () => {
    hashSpiegeln();
    const url = location.href;
    const fertig = () => { kopiertStatus.textContent = T('Link kopiert'); setTimeout(() => { kopiertStatus.textContent = ''; }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(fertig, () => window.prompt(T('Link'), url));
    else window.prompt(T('Link'), url);
  });
  neu.addEventListener('click', () => {
    z = parseHash('', DATEN, STOFFE);
    render(true);
    zeigeSchritt('elemente');
  });
  anfrage.addEventListener('click', e => { if (!z.elemente.length) e.preventDefault(); });

  zeigeSchritt(schritt);
  render(false);
}

/* Kleine Draufsicht-Skizze eines Elements (SVG) fuer die Kacheln */
function skizze(e) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const W = 120, H = 120, pad = 10;
  const k = (W - 2 * pad) / 180; /* 180 cm passen in die Breite */
  const b = e.breite * k, t = e.tiefe * k;
  const x = pad + ((W - 2 * pad) - b) / 2, y = pad + ((H - 2 * pad) - t) / 2;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('aria-hidden', 'true');
  const r = (rx, ry, rw, rh, f, s) => {
    const n = document.createElementNS(NS, 'rect');
    n.setAttribute('x', rx); n.setAttribute('y', ry); n.setAttribute('width', rw); n.setAttribute('height', rh);
    n.setAttribute('rx', 3); n.setAttribute('fill', f); if (s) n.setAttribute('stroke', s);
    svg.appendChild(n);
  };
  r(x, y, b, t, '#e7dfd1', '#9b9082');
  const arm = e.armBreite * k;
  if (e.armlehne === 'links') r(x, y, arm, t, '#cfc5b4');
  if (e.armlehne === 'rechts') r(x + b - arm, y, arm, t, '#cfc5b4');
  const al = e.armlehne === 'links' ? arm : 0, ar = e.armlehne === 'rechts' ? arm : 0;
  r(x + al, y, b - al - ar, 22 * k, '#cfc5b4');
  return svg;
}

init();
