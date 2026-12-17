import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
await import('../assets/data/stoffe.js');
await import('../assets/data/planer.js');
const STOFFE = globalThis.SOFATREND_STOFFE;
const DATEN = globalThis.SOFATREND_PLANER;
const M = DATEN.modena;

const { parseHash, serialisiere, anordnung, standardZustand, stoffBild, stoffZuZustand, massText,
        reiheGueltig, einfuegePosition, bereinige, offeneEnden } = await import('../assets/js/planer-modell.js');

const ord = (elemente) => anordnung({ modell: 'modena', elemente }, DATEN);

test('Standardplanung ohne Hash = Werksvorschlag 1', () => {
  const z = parseHash('', DATEN, STOFFE);
  assert.deepEqual(z, { modell: 'modena', elemente: ['1al-120', '1ar-120'], qualitaet: 'rebel', farbe: 'onyx-169' });
});

test('Round-Trip parse/serialisiere', () => {
  const h = 'modena/1al-100,1oa-100,1ar-120/glory/thyme-206';
  assert.equal(serialisiere(parseHash('#' + h, DATEN, STOFFE)), h);
  /* alte Links mit Rahmen/Fuss-Teilen werden ohne diese Teile weitergefuehrt */
  assert.equal(serialisiere(parseHash('#' + h + '/ohne/metall', DATEN, STOFFE)), h);
});

test('unbekannte Kuerzel werden verworfen, leere Liste erlaubt', () => {
  assert.deepEqual(parseHash('modena/1al-100,xx,1oa-100', DATEN, STOFFE).elemente, ['1al-100', '1oa-100']);
  assert.deepEqual(parseHash('modena/', DATEN, STOFFE).elemente, []);
  assert.deepEqual(parseHash('modena//rebel/onyx-169/rahmen/gleiter', DATEN, STOFFE).elemente, []);
});

test('alte Kuerzel aus frueheren Links werden auf Werksteile umgeschrieben', () => {
  assert.deepEqual(parseHash('modena/al,o,lr/rebel/onyx-169/rahmen/gleiter', DATEN, STOFFE).elemente, ['1al-100', '1oa-100', 'lcr-100']);
  assert.deepEqual(parseHash('modena/al2,m,ar3', DATEN, STOFFE).elemente, ['1al-120', '1oa-100', '1ar-140']);
  assert.deepEqual(parseHash('modena/ol1,or2', DATEN, STOFFE).elemente, ['abl-100', 'abr-120']);
});

test('Werksdaten: Bezeichnung, Artikelnummer, Masse aus der Typenliste', () => {
  const soll = {
    '1alr-100': ['1ALR SR100', '012-100-002', 156], '1al-100': ['1AL SR100', '011-100-002', 128],
    '1ar-100': ['1AR SR100', '013-100-002', 128], '1oa-100': ['1oA SR100', '010-100-002', 100],
    '1alr-120': ['1ALR SR120', '012-120-002', 176], '1al-120': ['1AL SR120', '011-120-002', 148],
    '1ar-120': ['1AR SR120', '013-120-002', 148], '1oa-120': ['1oA SR120', '010-120-002', 120],
    '1alr-140': ['1ALR SR140', '012-140-002', 196], '1al-140': ['1AL SR140', '011-140-002', 168],
    '1ar-140': ['1AR SR140', '013-140-002', 168], '1oa-140': ['1oA SR140', '010-140-002', 140],
    'abl-100': ['1oA+Abschlussteil links SR100', '141-100-002', 140], 'abr-100': ['1oA+Abschlussteil rechts SR100', '143-100-002', 140],
    'abl-120': ['1oA+Abschlussteil links SR120', '141-120-002', 160], 'abr-120': ['1oA+Abschlussteil rechts SR120', '143-120-002', 160],
    'lcl-100': ['Longchair links SR100', '041-100-002', 128], 'lcr-100': ['Longchair rechts SR100', '043-100-002', 128],
    'lcl-120': ['Longchair links SR120', '041-120-002', 148], 'lcr-120': ['Longchair rechts SR120', '043-120-002', 148],
    'se': ['Spitzecke', '080-085-002', 115]
  };
  for (const [k, [kurz, artikel, breite]] of Object.entries(soll)) {
    const e = M.elemente[k];
    assert.equal(e.kurz, kurz, k);
    assert.equal(e.artikel, artikel, k);
    assert.equal(e.breite, breite, k);
    assert.equal(e.tiefe, e.longchair ? 188 : 115, k);
  }
  for (const [k, e] of Object.entries(M.elemente)) {
    assert.ok(e.ruecken[0] >= 0 && e.ruecken[0] + e.ruecken[1] <= e.breite, k);
    assert.ok(e.armTiefe <= e.tiefe, k);
    assert.ok(M.gruppen.some(g => g.kuerzel.includes(k)), k + ' in einer Gruppe');
    assert.equal(e.hoehe + M.fuss.hoehe, 70, k + ' Gesamthoehe');
    assert.equal(e.sitzhoehe + M.fuss.hoehe, 41, k + ' Sitzhoehe');
    assert.ok(e.en && e.name && e.artikel, k);
  }
  assert.equal(M.elemente['abr-100-eck'].artikel, '143-100-002');
  assert.equal(M.elemente['abr-100-eck'].modell, 'abr-100');
});

test('unbekanntes Modell oder Stoff -> Standard', () => {
  assert.equal(parseHash('capri/1al-100', DATEN, STOFFE).modell, 'modena');
  const z = parseHash('modena/1al-100/nixda/blau', DATEN, STOFFE);
  assert.equal(z.qualitaet, 'rebel');
  assert.equal(z.farbe, 'onyx-169');
  const z2 = parseHash('modena/1al-100/glory/nixda', DATEN, STOFFE);
  assert.equal(z2.qualitaet, 'glory');
  assert.equal(z2.farbe, 'natural-01');
});

test('Werksvorschlaege ergeben die Masse der Typenliste', () => {
  const a1 = ord(['1al-120', '1ar-120']);
  assert.equal(massText(a1), '296 × 115 × 70 cm');
  assert.deepEqual(a1.teile.map(t => [t.x, t.z, t.drehung]), [[0, 0, 0], [148, 0, 0]]);
  assert.equal(a1.vollstaendig, true);
  assert.equal(massText(ord(['1al-120', 'lcr-120'])), '296 × 188 × 70 cm');          /* 2A */
  assert.equal(massText(ord(['lcl-120', '1ar-120'])), '296 × 188 × 70 cm');          /* 2B */
  const a3 = ord(['1al-120', '1ar-120', 'abr-100-eck']);                               /* 3A */
  assert.equal(massText(a3), '296 × 255 × 70 cm');
  const eck = a3.teile[2];
  assert.equal(eck.drehung, 1);
  assert.deepEqual(eck.bb, { x0: 181, x1: 296, z0: 115, z1: 255 });
  const a3b = ord(['abl-100-eck', '1al-120', '1ar-120']);                              /* 3B */
  assert.equal(massText(a3b), '296 × 255 × 70 cm');
  assert.deepEqual(a3b.teile[0].bb, { x0: 0, x1: 115, z0: 115, z1: 255 });
  assert.equal(a3b.teile[0].drehung, 3);
  assert.deepEqual(a3b.teile.slice(1).map(t => t.drehung), [0, 0]);
});

test('Spitzecke dreht die Reihe nach vorn', () => {
  const a = ord(['1al-120', '1oa-120', 'se', '1ar-120']);
  assert.equal(massText(a), '383 × 263 × 70 cm');
  assert.deepEqual(a.teile.map(t => t.drehung), [0, 0, 0, 1]);
  assert.deepEqual(a.teile[3].bb, { x0: 268, x1: 383, z0: 115, z1: 263 });
  /* zwei Spitzecken: U-Form, mittlerer Schenkel hinten */
  const u = ord(['1al-120', 'se', '1oa-120', 'se', '1ar-120']);
  assert.deepEqual(u.teile.map(t => t.drehung), [3, 3, 0, 0, 1]);
  assert.equal(massText(u), '350 × 263 × 70 cm');
});

test('Anreihregeln: nur Stoesse, die das Werk baut', () => {
  assert.equal(reiheGueltig(['1al-100', '1oa-100', '1ar-100'], M), true);
  assert.equal(reiheGueltig(['1al-100', '1al-100'], M), false, 'Armlehne gegen Armlehne');
  assert.equal(reiheGueltig(['1ar-100', '1oa-100'], M), false, 'Anreihseite gegen Armlehne');
  assert.equal(reiheGueltig(['1alr-100', '1oa-100'], M), false, 'Einzelsofa ist nicht anreihbar');
  assert.equal(reiheGueltig(['1al-100', 'abr-100'], M), true);
  assert.equal(reiheGueltig(['1al-100', 'abr-100', '1oa-100'], M), false, 'hinter dem Abschlussteil nichts mehr');
  assert.equal(reiheGueltig(['1al-100', 'lcr-100', '1oa-100'], M), false, 'hinter dem Longchair nichts mehr');
  assert.equal(reiheGueltig(['1al-100', '1oa-100', 'abr-100-eck'], M), false, 'ueber Eck nur vor einer Armlehne');
  assert.equal(reiheGueltig(['1al-100', 'lcr-100', 'abr-100-eck'], M), false, 'ueber Eck nicht vor dem Longchair');
  assert.equal(reiheGueltig(['1al-100', '1ar-100', 'abr-100-eck'], M), true);
  assert.equal(reiheGueltig(['abl-100-eck', '1al-100', '1ar-100', 'abr-100-eck'], M), true, 'U-Form');
  assert.equal(reiheGueltig(['abl-100-eck', '1alr-100', 'abr-100-eck'], M), false, 'U-Form: Abschlussteile ueberschneiden sich');
  assert.equal(reiheGueltig(['1al-100', 'se', '1oa-100', 'se', '1oa-100', 'se', '1ar-100'], M), false, 'hoechstens zwei Drehungen');
  assert.equal(reiheGueltig(['1al-100', 'se', '1ar-100'], M), true);
});

test('offene Enden und Vollstaendigkeit', () => {
  assert.deepEqual(offeneEnden(['1al-100', '1oa-100'], M), ['rechts']);
  assert.deepEqual(offeneEnden(['1oa-100', '1ar-100'], M), ['links']);
  assert.deepEqual(offeneEnden(['1oa-100'], M), ['links', 'rechts']);
  assert.deepEqual(offeneEnden(['1alr-140'], M), []);
  assert.deepEqual(offeneEnden(['1al-100', 'abr-100'], M), []);
  const a = ord(['1al-100', '1oa-100']);
  assert.equal(a.vollstaendig, false);
  assert.deepEqual(a.hinweise, ['Die Reihe ist rechts noch offen.']);
  assert.equal(ord([]).vollstaendig, false);
});

test('einfuegePosition: hinten anbauen, sonst vor dem Abschluss einfuegen', () => {
  assert.equal(einfuegePosition([], '1al-100', M), 0);
  assert.equal(einfuegePosition([], '1ar-100', M), -1, 'Reihe muss links fertig anfangen');
  assert.equal(einfuegePosition([], '1oa-100', M), -1);
  assert.equal(einfuegePosition([], 'abl-100-eck', M), 0);
  assert.equal(einfuegePosition(['1al-100'], '1oa-120', M), 1);
  assert.equal(einfuegePosition(['1al-100'], '1al-100', M), -1);
  assert.equal(einfuegePosition(['1al-120', '1ar-120'], '1oa-100', M), 1, 'Mittelteil vor die rechte Armlehne');
  assert.equal(einfuegePosition(['1al-120', '1ar-120'], 'se', M), 1);
  assert.equal(einfuegePosition(['1al-120', '1ar-120'], 'abr-100-eck', M), 2);
  assert.equal(einfuegePosition(['1al-120', '1ar-120'], '1ar-100', M), -1);
  assert.equal(einfuegePosition(['1al-120', '1ar-120', 'abr-100-eck'], '1oa-100', M), 1);
  assert.equal(einfuegePosition(['1alr-100'], '1oa-100', M), -1);
});

test('bereinige: laengster gueltiger Anfang, Reihe faengt fertig an', () => {
  assert.deepEqual(bereinige(['1al-100', '1oa-100', 'abr-100-eck', '1oa-100'], M), ['1al-100', '1oa-100']);
  assert.deepEqual(bereinige(['1oa-100', '1ar-100'], M), ['1ar-100'].filter(() => false));
  assert.deepEqual(bereinige(['xx', '1al-100', '1ar-100', 'xx'], M), ['1al-100', '1ar-100']);
  assert.deepEqual(parseHash('modena/1al-100,1al-100,1ar-100', DATEN, STOFFE).elemente, ['1al-100']);
});

test('anordnung: leere Liste', () => {
  const a = ord([]);
  assert.equal(a.gesamtBreite, 0);
  assert.equal(a.gesamtTiefe, 0);
  assert.equal(a.gesamtHoehe, 0);
  assert.equal(massText(a), '');
  assert.deepEqual(a.teile, []);
});

test('Stoffbild-Pfade wie in der Stoffkollektion', () => {
  const z = parseHash('modena/1al-100/rhythm/blush-92', DATEN, STOFFE);
  const { stoff, farbe } = stoffZuZustand(z, STOFFE);
  assert.equal(farbe, 'Blush 92');
  assert.equal(stoffBild(stoff, farbe, true), 'assets/img/stoffe/rhythm-blush-92-gross.webp');
  assert.equal(stoffBild(stoff, farbe, false), 'assets/img/stoffe/rhythm-blush-92.webp');
  assert.equal(standardZustand(DATEN, STOFFE, 'modena').modell, 'modena');
});
