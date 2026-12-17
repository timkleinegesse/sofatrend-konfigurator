/* ==========================================================================
   sofatrend - Planer: reine Logik ohne DOM.
   Zustand <-> Hash, Anreihregeln, Anordnung der Elemente (auch ueber Eck),
   Stoffbild-Pfade.
   Hash: modell/el,el,el/qualitaet/farbe
   z. B. modena/1al-120,1ar-120/rebel/onyx-169
   Alte Kuerzel (al1, m, lr1 ...) werden ueber modell.aliase umgeschrieben; die
   frueheren Teile Rahmen/Fuss (.../ohne/gleiter) werden ignoriert. Unzulaessige
   Folgen werden beim Lesen auf den laengsten gueltigen Anfang gekuerzt.
   ========================================================================== */

export function farbSlug(name) {
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function qSlug(stoff) { return stoff.name.toLowerCase(); }

export function stoffBild(stoff, farbe, gross) {
  return 'assets/img/stoffe/' + qSlug(stoff) + '-' + farbSlug(farbe) + (gross ? '-gross' : '') + '.webp';
}

export function standardZustand(daten, stoffe, modellSlug) {
  const slug = daten[modellSlug] ? modellSlug : Object.keys(daten)[0];
  const modell = daten[slug];
  const stoff = stoffe[0];
  return {
    modell: slug,
    elemente: modell.standard.slice(),
    qualitaet: qSlug(stoff),
    farbe: farbSlug(stoff.farben[0])
  };
}

/* ------------------------------------------------------------ Anreihregeln */

/* Fertige Enden: so darf eine Zusammenstellung links und rechts aufhoeren */
const FERTIG = { arm: true, abschluss: true, longchair: true };
/* Erlaubte Stoesse: rechter Anschluss des linken Teils | linker Anschluss des rechten */
const STOSS = { 'offen|offen': true, 'arm|eck': true, 'eck|arm': true };
const MAX_DREHUNGEN = 2;

export function stossErlaubt(a, b) {
  return !!STOSS[a.anschluss.rechts + '|' + b.anschluss.links];
}

function dreht(e) { return !!(e.ecke || e.eckAnbau); }

/* Prueft eine Folge von Kuerzeln: Stoesse, Zahl der Richtungswechsel, keine
   Ueberschneidung der Grundrisse. Unvollstaendige (offene) Enden sind erlaubt. */
export function reiheGueltig(kuerzel, modell) {
  const E = modell.elemente;
  if (kuerzel.some(k => !E[k])) return false;
  for (let i = 1; i < kuerzel.length; i++) if (!stossErlaubt(E[kuerzel[i - 1]], E[kuerzel[i]])) return false;
  if (kuerzel.filter(k => dreht(E[k])).length > MAX_DREHUNGEN) return false;
  const teile = grundriss(kuerzel, modell).teile;
  for (let i = 0; i < teile.length; i++) {
    for (let j = i + 1; j < teile.length; j++) {
      const a = teile[i].bb, b = teile[j].bb;
      if (a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5 && a.z0 < b.z1 - 0.5 && b.z0 < a.z1 - 0.5) return false;
    }
  }
  return true;
}

/* Darf die Reihe links so anfangen? (nur fertige Enden, sonst bliebe eine
   Anreihseite offen, denn angebaut wird immer rechts) */
export function darfAnfangen(k, modell) {
  const e = modell.elemente[k];
  return !!(e && FERTIG[e.anschluss.links]);
}

/* Wo liesse sich Element k in die Reihe einfuegen? Bevorzugt hinten, sonst
   die hinterste Stelle, an der beide Stoesse passen. -1: nirgends. */
export function einfuegePosition(kuerzel, k, modell) {
  if (!modell.elemente[k]) return -1;
  if (!kuerzel.length) return darfAnfangen(k, modell) ? 0 : -1;
  for (let i = kuerzel.length; i >= 1; i--) {
    const neu = kuerzel.slice(0, i).concat([k], kuerzel.slice(i));
    if (reiheGueltig(neu, modell)) return i;
  }
  return -1;
}

/* Laengster gueltiger Anfang einer Folge (unbekannte Kuerzel fallen vorher weg) */
export function bereinige(kuerzel, modell) {
  const E = modell.elemente;
  const rest = kuerzel.filter(k => E[k]);
  while (rest.length && !darfAnfangen(rest[0], modell)) rest.shift();
  let n = 0;
  while (n < rest.length && reiheGueltig(rest.slice(0, n + 1), modell)) n++;
  return rest.slice(0, n);
}

/* Fehlende fertige Enden als Hinweistexte (leer = vollstaendig) */
export function offeneEnden(kuerzel, modell) {
  const E = modell.elemente;
  const h = [];
  if (!kuerzel.length) return h;
  if (!FERTIG[E[kuerzel[0]].anschluss.links]) h.push('links');
  if (!FERTIG[E[kuerzel[kuerzel.length - 1]].anschluss.rechts]) h.push('rechts');
  return h;
}

/* Hash lesen. Unbekanntes wird auf den Standard zurueckgesetzt, nie geworfen. */
export function parseHash(hash, daten, stoffe) {
  const raw = String(hash || '').replace(/^#/, '');
  const teile = raw.split('/');
  const z = standardZustand(daten, stoffe, teile[0]);
  const modell = daten[z.modell];
  if (teile[0] !== z.modell) return z;

  if (teile.length > 1) {
    const aliase = modell.aliase || {};
    z.elemente = bereinige(teile[1].split(',').map(k => aliase[k] || k), modell);
  }
  const stoff = stoffe.find(s => qSlug(s) === teile[2]);
  if (stoff) {
    z.qualitaet = qSlug(stoff);
    const farbe = stoff.farben.find(f => farbSlug(f) === teile[3]);
    z.farbe = farbSlug(farbe || stoff.farben[0]);
  }
  return z;
}

export function serialisiere(z) {
  return [z.modell, z.elemente.join(','), z.qualitaet, z.farbe].join('/');
}

/* Stoff und Farbe (Originalnamen) zu einem Zustand */
export function stoffZuZustand(z, stoffe) {
  const stoff = stoffe.find(s => qSlug(s) === z.qualitaet) || stoffe[0];
  const farbe = stoff.farben.find(f => farbSlug(f) === z.farbe) || stoff.farben[0];
  return { stoff, farbe };
}

/* ---------------------------------------------------------------- Grundriss */

/* Richtung der Reihe: 0 = nach rechts (+x), 1 = nach vorn (+z), 2 = nach
   links, 3 = nach hinten. Elemente liegen rechts der Laufrichtung, der
   Ruecken links davon. Jede Drehung geht um 90 Grad nach rechts. */
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/* Legt die Elemente entlang des Weges ab, Startrichtung h0. Liefert Teile mit
   Ursprung (x, z; linke hintere Ecke in lokalen Koordinaten), Drehung,
   Grundriss bb und Schenkel-Nummer. Noch nicht verschoben. */
function ablegen(kuerzel, modell, h0) {
  const E = modell.elemente;
  const teile = [];
  let x = 0, z = 0, h = h0, schenkel = 0;
  const vor = (l) => { x += DIR[h][0] * l; z += DIR[h][1] * l; };
  const drehen = () => { h = (h + 1) % 4; schenkel++; };
  kuerzel.forEach((k, i) => {
    const e = E[k];
    if (e.eckAnbau === 'rechts') {
      /* quer vor die Armlehne: drehen, um die Tiefe des Vorgaengers nach vorn */
      drehen();
      vor(i > 0 ? E[kuerzel[i - 1]].tiefe : 0);
    }
    const r = DIR[(h + 1) % 4];
    const ecken = [[x, z], [x + DIR[h][0] * e.breite, z + DIR[h][1] * e.breite],
                   [x + r[0] * e.tiefe, z + r[1] * e.tiefe],
                   [x + DIR[h][0] * e.breite + r[0] * e.tiefe, z + DIR[h][1] * e.breite + r[1] * e.tiefe]];
    teile.push({ kuerzel: k, x, z, drehung: h, breite: e.breite, tiefe: e.tiefe, element: e, schenkel,
                 bb: { x0: Math.min(...ecken.map(p => p[0])), x1: Math.max(...ecken.map(p => p[0])),
                       z0: Math.min(...ecken.map(p => p[1])), z1: Math.max(...ecken.map(p => p[1])) } });
    vor(e.breite);
    if (e.ecke) { drehen(); vor(e.tiefe); }
    if (e.eckAnbau === 'links') { vor(i + 1 < kuerzel.length ? E[kuerzel[i + 1]].tiefe : 0); drehen(); }
  });
  return { teile, schenkel: schenkel + 1 };
}

/* Grundriss mit Ursprung links hinten: der Hauptschenkel laeuft nach rechts
   (hinten an der Wand), die anderen nach vorn. Hauptschenkel: bei drei
   Schenkeln der mittlere, bei zweien der mit mehr Elementen (sonst der erste). */
export function grundriss(kuerzel, modell) {
  const probe = ablegen(kuerzel, modell, 0);
  let haupt = 0;
  if (probe.schenkel >= 3) haupt = 1;
  else if (probe.schenkel === 2) {
    const n = [0, 0];
    probe.teile.forEach(t => { n[t.schenkel]++; });
    haupt = n[1] > n[0] ? 1 : 0;
  }
  const { teile, schenkel } = haupt ? ablegen(kuerzel, modell, (4 - haupt) % 4) : probe;
  const x0 = Math.min(0, ...teile.map(t => t.bb.x0)), z0 = Math.min(0, ...teile.map(t => t.bb.z0));
  teile.forEach(t => {
    t.x -= x0; t.z -= z0;
    t.bb = { x0: t.bb.x0 - x0, x1: t.bb.x1 - x0, z0: t.bb.z0 - z0, z1: t.bb.z1 - z0 };
  });
  return { teile, schenkel };
}

/* Elemente im Grundriss (cm, Ursprung links hinten) mit Gesamtmass.
   gesamtHoehe = Oberkante Ruecken/Armlehne ueber dem Boden inkl. Fuss.
   hinweise: offene Enden; vollstaendig: beide Enden fertig. */
export function anordnung(z, daten) {
  const modell = daten[z.modell];
  const { teile } = grundriss(z.elemente, modell);
  let gesamtBreite = 0, gesamtTiefe = 0, gesamtHoehe = 0;
  teile.forEach(t => {
    gesamtBreite = Math.max(gesamtBreite, t.bb.x1);
    gesamtTiefe = Math.max(gesamtTiefe, t.bb.z1);
    gesamtHoehe = Math.max(gesamtHoehe, t.element.hoehe + modell.fuss.hoehe);
  });
  const offen = offeneEnden(z.elemente, modell);
  const hinweise = offen.map(s => 'Die Reihe ist ' + s + ' noch offen.');
  return { teile, gesamtBreite, gesamtTiefe, gesamtHoehe, hinweise, vollstaendig: teile.length > 0 && !offen.length };
}

/* "296 × 115 × 70 cm" (Breite × Tiefe × Hoehe), leer ohne Elemente */
export function massText(a) {
  return a.gesamtBreite ? a.gesamtBreite + ' × ' + a.gesamtTiefe + ' × ' + a.gesamtHoehe + ' cm' : '';
}
