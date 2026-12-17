import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../assets/data/stoffe.js');
await import('../assets/data/planer.js');
const STOFFE = globalThis.SOFATREND_STOFFE;
const DATEN = globalThis.SOFATREND_PLANER;

const { parseHash, serialisiere, anordnung, standardZustand, stoffBild, stoffZuZustand } =
  await import('../assets/js/planer-modell.js');

test('Standardplanung ohne Hash', () => {
  const z = parseHash('', DATEN, STOFFE);
  assert.deepEqual(z, { modell: 'modena', elemente: ['al', 'o', 'lr'], qualitaet: 'rebel',
                        farbe: 'onyx-169', rahmen: true, fuss: 'gleiter' });
});

test('Round-Trip parse/serialisiere', () => {
  const h = 'modena/o,o,ar/glory/thyme-206/ohne/metall';
  assert.equal(serialisiere(parseHash('#' + h, DATEN, STOFFE)), h);
});

test('ungueltige Kuerzel werden verworfen, leere Liste erlaubt', () => {
  assert.deepEqual(parseHash('modena/al,xx,o', DATEN, STOFFE).elemente, ['al', 'o']);
  assert.deepEqual(parseHash('modena/', DATEN, STOFFE).elemente, []);
  assert.deepEqual(parseHash('modena//rebel/onyx-169/rahmen/gleiter', DATEN, STOFFE).elemente, []);
});

test('unbekanntes Modell oder Stoff -> Standard', () => {
  assert.equal(parseHash('capri/al', DATEN, STOFFE).modell, 'modena');
  const z = parseHash('modena/al/nixda/blau', DATEN, STOFFE);
  assert.equal(z.qualitaet, 'rebel');
  assert.equal(z.farbe, 'onyx-169');
  const z2 = parseHash('modena/al/glory/nixda', DATEN, STOFFE);
  assert.equal(z2.qualitaet, 'glory');
  assert.equal(z2.farbe, 'natural-01');
  assert.equal(parseHash('modena/al/rebel/onyx-169/rahmen/holz', DATEN, STOFFE).fuss, 'gleiter');
});

test('anordnung: x-Positionen, Gesamtmasse', () => {
  const a = anordnung(standardZustand(DATEN, STOFFE, 'modena'), DATEN);
  assert.deepEqual(a.teile.map(t => t.x), [0, 112, 197]);
  assert.equal(a.gesamtBreite, 112 + 85 + 112);
  assert.equal(a.gesamtTiefe, 170);
  assert.deepEqual(a.hinweise, []);
});

test('anordnung: leere Liste', () => {
  const a = anordnung({ modell: 'modena', elemente: [] }, DATEN);
  assert.equal(a.gesamtBreite, 0);
  assert.equal(a.gesamtTiefe, 0);
  assert.deepEqual(a.teile, []);
});

test('anordnung: Hinweise bei Longchair/Armlehne an falscher Stelle', () => {
  const a = anordnung({ modell: 'modena', elemente: ['lr', 'o', 'al'] }, DATEN);
  assert.deepEqual(a.hinweise, ['Longchair rechts gehört an das rechte Ende.',
                                'Armlehne links steht nicht am linken Ende.']);
  const b = anordnung({ modell: 'modena', elemente: ['ar', 'o'] }, DATEN);
  assert.deepEqual(b.hinweise, ['Armlehne rechts steht nicht am rechten Ende.']);
});

test('Stoffbild-Pfade wie in der Stoffkollektion', () => {
  const z = parseHash('modena/al/rhythm/blush-92', DATEN, STOFFE);
  const { stoff, farbe } = stoffZuZustand(z, STOFFE);
  assert.equal(farbe, 'Blush 92');
  assert.equal(stoffBild(stoff, farbe, true), 'assets/img/stoffe/rhythm-blush-92-gross.webp');
  assert.equal(stoffBild(stoff, farbe, false), 'assets/img/stoffe/rhythm-blush-92.webp');
});
