/* ==========================================================================
   sofatrend - Planer: reine Logik ohne DOM.
   Zustand <-> Hash, Anordnung der Elemente, Stoffbild-Pfade.
   Hash: modell/el,el,el/qualitaet/farbe
   z. B. modena/al1,m,lr1/rebel/onyx-169
   Alte Kuerzel (al, ar, o, lr) werden ueber modell.aliase umgeschrieben; die
   frueheren Teile Rahmen/Fuss (.../ohne/gleiter) werden ignoriert.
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

/* Hash lesen. Unbekanntes wird auf den Standard zurueckgesetzt, nie geworfen. */
export function parseHash(hash, daten, stoffe) {
  const raw = String(hash || '').replace(/^#/, '');
  const teile = raw.split('/');
  const z = standardZustand(daten, stoffe, teile[0]);
  const modell = daten[z.modell];
  if (teile[0] !== z.modell) return z;

  if (teile.length > 1) {
    const aliase = modell.aliase || {};
    z.elemente = teile[1].split(',').map(k => aliase[k] || k)
      .filter(k => Object.prototype.hasOwnProperty.call(modell.elemente, k));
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

/* Elemente von links nach rechts, x = linke Kante in cm, Ursprung links.
   gesamtHoehe = Oberkante Ruecken/Armlehne ueber dem Boden inkl. Fuss. */
export function anordnung(z, daten) {
  const modell = daten[z.modell];
  const teile = [];
  const hinweise = [];
  let x = 0;
  let gesamtTiefe = 0;
  let gesamtHoehe = 0;
  const n = z.elemente.length;
  z.elemente.forEach((k, i) => {
    const e = modell.elemente[k];
    teile.push({ kuerzel: k, x, breite: e.breite, tiefe: e.tiefe, element: e });
    x += e.breite;
    gesamtTiefe = Math.max(gesamtTiefe, e.tiefe);
    gesamtHoehe = Math.max(gesamtHoehe, e.hoehe + modell.fuss.hoehe);
    if (e.ende === 'links' && i !== 0) hinweise.push(e.name + ' gehört an das linke Ende.');
    if (e.ende === 'rechts' && i !== n - 1) hinweise.push(e.name + ' gehört an das rechte Ende.');
  });
  return { teile, gesamtBreite: x, gesamtTiefe, gesamtHoehe, hinweise: [...new Set(hinweise)] };
}

/* "350 × 160 × 77 cm" (Breite × Tiefe × Hoehe), leer ohne Elemente */
export function massText(a) {
  return a.gesamtBreite ? a.gesamtBreite + ' × ' + a.gesamtTiefe + ' × ' + a.gesamtHoehe + ' cm' : '';
}
