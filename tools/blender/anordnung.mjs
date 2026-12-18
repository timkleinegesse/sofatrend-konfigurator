/* Elementpositionen der Werksvorschlaege fuer render.py: node anordnung.mjs [ziel.json] (im Ordner tools/blender) */
globalThis.window = globalThis;
await import('../../assets/data/stoffe.js');
await import('../../assets/data/planer.js');
const DATEN = globalThis.SOFATREND_PLANER;
const { anordnung } = await import('../../assets/js/planer-modell.js');
const VORSCHLAEGE = {
  '1':  ['1al-120', '1ar-120'],
  '2A': ['1al-120', 'lcr-120'],
  '2B': ['lcl-120', '1ar-120'],
  '3A': ['1al-120', '1ar-120', 'abr-100-eck'],
  '3B': ['abl-100-eck', '1al-120', '1ar-120'],
};
const out = { modell: { fuss: DATEN.modena.fuss, ruecken: DATEN.modena.ruecken }, vorschlaege: {} };
for (const [k, el] of Object.entries(VORSCHLAEGE)) {
  const a = anordnung({ modell: 'modena', elemente: el }, DATEN);
  if (!a.vollstaendig) throw new Error('unvollstaendig ' + k);
  out.vorschlaege[k] = { elemente: el, gesamtBreite: a.gesamtBreite, gesamtTiefe: a.gesamtTiefe, gesamtHoehe: a.gesamtHoehe,
    teile: a.teile.map(t => ({ kuerzel: t.kuerzel, x: t.x, z: t.z, drehung: t.drehung, breite: t.breite, tiefe: t.tiefe, element: t.element })) };
}
const fs = await import('node:fs');
fs.writeFileSync(process.argv[2] || 'anordnung.json', JSON.stringify(out, null, 1));
for (const [k, v] of Object.entries(out.vorschlaege)) console.log(k, v.gesamtBreite + 'x' + v.gesamtTiefe, v.teile.map(t => `${t.kuerzel}@${t.x},${t.z},d${t.drehung}`).join(' '));
