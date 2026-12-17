/* ==========================================================================
   sofatrend - Planer: reine Logik ohne DOM.
   Zustand <-> Hash, Anordnung der Elemente, Stoffbild-Pfade.
   Hash: modell/el,el,el/qualitaet/farbe/rahmen|ohne/fuss
   z. B. modena/al,o,lr/rebel/onyx-169/rahmen/gleiter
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
    farbe: farbSlug(stoff.farben[0]),
    rahmen: true,
    fuss: modell.fuesse[0].slug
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
    z.elemente = teile[1].split(',').filter(k => Object.prototype.hasOwnProperty.call(modell.elemente, k));
  }
  const stoff = stoffe.find(s => qSlug(s) === teile[2]);
  if (stoff) {
    z.qualitaet = qSlug(stoff);
    const farbe = stoff.farben.find(f => farbSlug(f) === teile[3]);
    z.farbe = farbSlug(farbe || stoff.farben[0]);
  }
  if (teile[4] === 'ohne') z.rahmen = false;
  if (modell.fuesse.some(f => f.slug === teile[5])) z.fuss = teile[5];
  return z;
}

export function serialisiere(z) {
  return [z.modell, z.elemente.join(','), z.qualitaet, z.farbe,
          z.rahmen ? 'rahmen' : 'ohne', z.fuss].join('/');
}

/* Stoff und Farbe (Originalnamen) zu einem Zustand */
export function stoffZuZustand(z, stoffe) {
  const stoff = stoffe.find(s => qSlug(s) === z.qualitaet) || stoffe[0];
  const farbe = stoff.farben.find(f => farbSlug(f) === z.farbe) || stoff.farben[0];
  return { stoff, farbe };
}

/* Elemente von links nach rechts, x = linke Kante in cm, Ursprung links. */
export function anordnung(z, daten) {
  const modell = daten[z.modell];
  const teile = [];
  const hinweise = [];
  let x = 0;
  let gesamtTiefe = 0;
  z.elemente.forEach((k, i) => {
    const e = modell.elemente[k];
    teile.push({ kuerzel: k, x, breite: e.breite, tiefe: e.tiefe, element: e });
    x += e.breite;
    gesamtTiefe = Math.max(gesamtTiefe, e.tiefe);
    const letztes = i === z.elemente.length - 1;
    const erstes = i === 0;
    if (e.longchair && !letztes) hinweise.push('Longchair rechts gehört an das rechte Ende.');
    if (e.armlehne === 'links' && !erstes) hinweise.push('Armlehne links steht nicht am linken Ende.');
    if (e.armlehne === 'rechts' && !letztes && !e.longchair) hinweise.push('Armlehne rechts steht nicht am rechten Ende.');
  });
  return { teile, gesamtBreite: x, gesamtTiefe, hinweise: [...new Set(hinweise)] };
}
