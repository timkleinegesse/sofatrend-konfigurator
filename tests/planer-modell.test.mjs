import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../assets/data/stoffe.js');
await import('../assets/data/planer.js');
const STOFFE = globalThis.SOFATREND_STOFFE;
const DATEN = globalThis.SOFATREND_PLANER;

const { parseHash, serialisiere, anordnung, standardZustand, stoffBild, stoffZuZustand, massText } =
  await import('../assets/js/planer-modell.js');

test('Standardplanung ohne Hash', () => {
  const z = parseHash('', DATEN, STOFFE);
  assert.deepEqual(z, { modell: 'modena', elemente: ['al1', 'm', 'lr1'], qualitaet: 'rebel',
                        farbe: 'onyx-169' });
});

test('Round-Trip parse/serialisiere', () => {
  const h = 'modena/m,m,ar2/glory/thyme-206';
  assert.equal(serialisiere(parseHash('#' + h, DATEN, STOFFE)), h);
  /* alte Links mit Rahmen/Fuss-Teilen werden ohne diese Teile weitergefuehrt */
  assert.equal(serialisiere(parseHash('#' + h + '/ohne/metall', DATEN, STOFFE)), h);
});

test('ungueltige Kuerzel werden verworfen, leere Liste erlaubt', () => {
  assert.deepEqual(parseHash('modena/al1,xx,m', DATEN, STOFFE).elemente, ['al1', 'm']);
  assert.deepEqual(parseHash('modena/', DATEN, STOFFE).elemente, []);
  assert.deepEqual(parseHash('modena//rebel/onyx-169/rahmen/gleiter', DATEN, STOFFE).elemente, []);
});

test('alte Kuerzel aus frueheren Links werden umgeschrieben', () => {
  assert.deepEqual(parseHash('modena/al,o,lr/rebel/onyx-169/rahmen/gleiter', DATEN, STOFFE).elemente, ['al1', 'm', 'lr1']);
  assert.deepEqual(parseHash('modena/al,ar', DATEN, STOFFE).elemente, ['al1', 'ar1']);
});

test('alle Elemente: Ruecken liegt innerhalb der Breite, Armlehne nicht tiefer als Element', () => {
  for (const [k, e] of Object.entries(DATEN.modena.elemente)) {
    assert.ok(e.ruecken[0] >= 0 && e.ruecken[0] + e.ruecken[1] <= e.breite, k);
    assert.ok(e.armTiefe <= e.tiefe, k);
    assert.ok(DATEN.modena.gruppen.some(g => g.kuerzel.includes(k)), k + ' in einer Gruppe');
  }
});

test('unbekanntes Modell oder Stoff -> Standard', () => {
  assert.equal(parseHash('capri/al1', DATEN, STOFFE).modell, 'modena');
  const z = parseHash('modena/al1/nixda/blau', DATEN, STOFFE);
  assert.equal(z.qualitaet, 'rebel');
  assert.equal(z.farbe, 'onyx-169');
  const z2 = parseHash('modena/al1/glory/nixda', DATEN, STOFFE);
  assert.equal(z2.qualitaet, 'glory');
  assert.equal(z2.farbe, 'natural-01');
});

test('anordnung: x-Positionen, Gesamtmasse', () => {
  const a = anordnung(standardZustand(DATEN, STOFFE, 'modena'), DATEN);
  assert.deepEqual(a.teile.map(t => t.x), [0, 125, 225]);
  assert.equal(a.gesamtBreite, 125 + 100 + 125);
  assert.equal(a.gesamtTiefe, 160);
  assert.equal(a.gesamtHoehe, 74 + DATEN.modena.fuss.hoehe);
  assert.equal(massText(a), '350 × 160 × ' + (74 + DATEN.modena.fuss.hoehe) + ' cm');
  assert.deepEqual(a.hinweise, []);
});

test('anordnung: leere Liste', () => {
  const a = anordnung({ modell: 'modena', elemente: [] }, DATEN);
  assert.equal(a.gesamtBreite, 0);
  assert.equal(a.gesamtTiefe, 0);
  assert.equal(a.gesamtHoehe, 0);
  assert.equal(massText(a), '');
  assert.deepEqual(a.teile, []);
});

test('anordnung: Hinweise bei Longchair/Armlehne an falscher Stelle', () => {
  const a = anordnung({ modell: 'modena', elemente: ['lr1', 'm', 'al1'] }, DATEN);
  assert.deepEqual(a.hinweise, ['Longchair rechts S gehört an das rechte Ende.',
                                'Armlehne links S gehört an das linke Ende.']);
  const b = anordnung({ modell: 'modena', elemente: ['ar2', 'ol1'] }, DATEN);
  assert.deepEqual(b.hinweise, ['Armlehne rechts M gehört an das rechte Ende.',
                                'Offener Abschluss links S gehört an das linke Ende.']);
  assert.deepEqual(anordnung({ modell: 'modena', elemente: ['ol1', 'm', 'or1'] }, DATEN).hinweise, []);
});

test('Stoffbild-Pfade wie in der Stoffkollektion', () => {
  const z = parseHash('modena/al1/rhythm/blush-92', DATEN, STOFFE);
  const { stoff, farbe } = stoffZuZustand(z, STOFFE);
  assert.equal(farbe, 'Blush 92');
  assert.equal(stoffBild(stoff, farbe, true), 'assets/img/stoffe/rhythm-blush-92-gross.webp');
  assert.equal(stoffBild(stoff, farbe, false), 'assets/img/stoffe/rhythm-blush-92.webp');
});
