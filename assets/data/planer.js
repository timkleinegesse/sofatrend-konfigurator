/* ==========================================================================
   Planer-Daten: Modelle mit anreihbaren Elementen fuer den 3D-Planer.

   Modena nach der Typen- und Preisliste des Werks (25002 MODENA, gueltig bis
   31.12.2026; OneDrive: Sofatrend/Website-Material/Preislisten/Freie Modelle).
   Bezeichnungen, Artikelnummern und Masse (B x T in cm) sind daraus uebernommen:
     Grundmasse: Gesamthoehe 70, Gesamttiefe 115, Sitztiefe 85, Sitzhoehe 41,
     Armlehne (AT) 28 cm breit. Fuss laut Liste: Kunststofffuss schwarz
     (optionaler Holzrahmen gegen Aufpreis wird hier nicht angeboten).
     SR = Sitzbreite (100 / 120 / 140 cm). 1AL = 1-Sitzer Armlehne links,
     1AR = rechts, 1ALR = beidseitig, 1oA = ohne Armlehne.

   Anreihregeln (siehe planer-modell.js): jedes Element hat je Seite einen
   Anschluss:
     offen       Anreihseite, braucht ein Nachbarelement
     arm         Armlehne (fertiges Ende)
     abschluss   Abschlussteil (fertiges Ende)
     longchair   Longchair-Ende (fertiges Ende, kein Anbau davor/dahinter)
     eck         "ueber Eck" angebautes Abschlussteil: liegt vor einer Armlehne
   Erlaubte Stoesse: offen|offen, arm|eck, eck|arm. Eine Zusammenstellung ist
   vollstaendig, wenn beide Enden fertig sind (arm, abschluss, longchair).
   Richtungswechsel: Spitzecke (ecke) dreht die Reihe um 90 Grad nach vorn;
   Abschlussteile "ueber Eck" (eckAnbau) liegen quer vor der Armlehne, wie in
   den Werksvorschlaegen 3A/3B. Hoechstens zwei Richtungswechsel.

   Kuerzel (im Link gespeichert, nicht aendern):
     1oa-100/120/140   1-Sitzer ohne Armlehne
     1al-…, 1ar-…      1-Sitzer Armlehne links / rechts
     1alr-…            1-Sitzer Armlehne links und rechts (steht allein)
     abl-100/120, abr-…        1-Sitzer + Abschlussteil links / rechts
     abl-…-eck, abr-…-eck      dasselbe Teil, ueber Eck vor der Armlehne
     lcl-100/120, lcr-…        Longchair links / rechts
     se                        Spitzecke
   Alte Kuerzel aus frueheren Links: siehe aliase.

   Felder je Element:
     name, en             Bezeichnung (de/en), kurz = Werksbezeichnung, artikel = Artikel-Nr.
     breite, tiefe        Aussenmass (cm)
     hoehe, sitzhoehe     Oberkanten ohne Fuss (Gesamthoehe 70 und Sitzhoehe 41
                          ergeben sich mit dem Fuss)
     arm                  'links' | 'rechts' | 'beide' | null
     armBreite, armTiefe  Armlehne (Tiefe < tiefe beim Longchair)
     ruecken              [x, breite] der Rueckenlehne, x ab linker Kante
     anschluss            { links, rechts } wie oben
     longchair            Sitz tiefer als die Reihe
     ecke                 Spitzecke: zweiter Ruecken rechts, Reihe dreht danach
     eckAnbau             'links' | 'rechts': Abschlussteil quer vor der Armlehne
     modell               Name des GLB (wenn nicht gleich dem Kuerzel)
   ========================================================================== */

(typeof window !== 'undefined' ? window : globalThis).SOFATREND_PLANER = (() => {
  const FUSS = 3;                                  /* Fusshoehe (geschaetzt, nicht in der Liste) */
  const H = { hoehe: 70 - FUSS, sitzhoehe: 41 - FUSS };
  const T = 115, LC = 188, ARM = 28;
  const el = (p) => Object.assign({ arm: null, armBreite: 0, armTiefe: 0, longchair: false, ecke: false,
                                    eckAnbau: null, modell: null }, H, p);
  const art = (nr, sr) => nr + '-' + sr + '-002';
  const E = {};
  [100, 120, 140].forEach(sr => {
    E['1oa-' + sr] = el({ name: '1-Sitzer ohne Armlehne SR' + sr, en: 'Single seat without armrest SR' + sr,
      kurz: '1oA SR' + sr, artikel: art('010', sr), breite: sr, tiefe: T,
      ruecken: [0, sr], anschluss: { links: 'offen', rechts: 'offen' } });
    E['1al-' + sr] = el({ name: '1-Sitzer Armlehne links SR' + sr, en: 'Single seat, armrest left SR' + sr,
      kurz: '1AL SR' + sr, artikel: art('011', sr), breite: sr + ARM, tiefe: T,
      arm: 'links', armBreite: ARM, armTiefe: T, ruecken: [ARM, sr],
      anschluss: { links: 'arm', rechts: 'offen' } });
    E['1ar-' + sr] = el({ name: '1-Sitzer Armlehne rechts SR' + sr, en: 'Single seat, armrest right SR' + sr,
      kurz: '1AR SR' + sr, artikel: art('013', sr), breite: sr + ARM, tiefe: T,
      arm: 'rechts', armBreite: ARM, armTiefe: T, ruecken: [0, sr],
      anschluss: { links: 'offen', rechts: 'arm' } });
    E['1alr-' + sr] = el({ name: '1-Sitzer Armlehne links und rechts SR' + sr, en: 'Single seat, armrests both sides SR' + sr,
      kurz: '1ALR SR' + sr, artikel: art('012', sr), breite: sr + 2 * ARM, tiefe: T,
      arm: 'beide', armBreite: ARM, armTiefe: T, ruecken: [ARM, sr],
      anschluss: { links: 'arm', rechts: 'arm' } });
  });
  [100, 120].forEach(sr => {
    const AB = 40;   /* Abschlussteil: Sitz laeuft 40 cm ueber den Ruecken hinaus (140 = 100 + 40) */
    E['abl-' + sr] = el({ name: '1-Sitzer + Abschlussteil links SR' + sr, en: 'Single seat + end section left SR' + sr,
      kurz: '1oA+Abschlussteil links SR' + sr, artikel: art('141', sr), breite: sr + AB, tiefe: T,
      ruecken: [AB, sr], anschluss: { links: 'abschluss', rechts: 'offen' } });
    E['abr-' + sr] = el({ name: '1-Sitzer + Abschlussteil rechts SR' + sr, en: 'Single seat + end section right SR' + sr,
      kurz: '1oA+Abschlussteil rechts SR' + sr, artikel: art('143', sr), breite: sr + AB, tiefe: T,
      ruecken: [0, sr], anschluss: { links: 'offen', rechts: 'abschluss' } });
    E['abl-' + sr + '-eck'] = el(Object.assign({}, E['abl-' + sr], {
      name: '1-Sitzer + Abschlussteil links SR' + sr + ', über Eck', en: 'Single seat + end section left SR' + sr + ', corner',
      anschluss: { links: 'abschluss', rechts: 'eck' }, eckAnbau: 'links', modell: 'abl-' + sr }));
    E['abr-' + sr + '-eck'] = el(Object.assign({}, E['abr-' + sr], {
      name: '1-Sitzer + Abschlussteil rechts SR' + sr + ', über Eck', en: 'Single seat + end section right SR' + sr + ', corner',
      anschluss: { links: 'eck', rechts: 'abschluss' }, eckAnbau: 'rechts', modell: 'abr-' + sr }));
    E['lcl-' + sr] = el({ name: 'Longchair links SR' + sr, en: 'Longchair left SR' + sr,
      kurz: 'Longchair links SR' + sr, artikel: art('041', sr), breite: sr + ARM, tiefe: LC,
      arm: 'links', armBreite: ARM, armTiefe: T, ruecken: [ARM, sr], longchair: true,
      anschluss: { links: 'longchair', rechts: 'offen' } });
    E['lcr-' + sr] = el({ name: 'Longchair rechts SR' + sr, en: 'Longchair right SR' + sr,
      kurz: 'Longchair rechts SR' + sr, artikel: art('043', sr), breite: sr + ARM, tiefe: LC,
      arm: 'rechts', armBreite: ARM, armTiefe: T, ruecken: [0, sr], longchair: true,
      anschluss: { links: 'offen', rechts: 'longchair' } });
  });
  E.se = el({ name: 'Spitzecke', en: 'Corner element', kurz: 'Spitzecke', artikel: '080-085-002',
    breite: T, tiefe: T, ruecken: [0, T], ecke: true, anschluss: { links: 'offen', rechts: 'offen' } });

  return {
    modena: {
      name: 'Modena',
      seite: 'https://timkleinegesse.github.io/mywebsite/modell-modena.html',
      /* Werksvorschlag 1: 1AL SR120 + 1AR SR120 = 296 x 115 cm */
      standard: ['1al-120', '1ar-120'],
      elemente: E,
      /* Kacheln im Schritt Elemente, gruppiert */
      gruppen: [
        { name: '1-Sitzer Armlehne links', en: 'Single seat, armrest left', kuerzel: ['1al-100', '1al-120', '1al-140'] },
        { name: '1-Sitzer ohne Armlehne', en: 'Single seat without armrest', kuerzel: ['1oa-100', '1oa-120', '1oa-140'] },
        { name: '1-Sitzer Armlehne rechts', en: 'Single seat, armrest right', kuerzel: ['1ar-100', '1ar-120', '1ar-140'] },
        { name: '1-Sitzer + Abschlussteil', en: 'Single seat + end section', kuerzel: ['abl-100', 'abl-120', 'abr-100', 'abr-120'] },
        { name: 'Abschlussteil über Eck (quer vor der Armlehne)', en: 'End section around the corner (across, in front of the armrest)',
          kuerzel: ['abl-100-eck', 'abl-120-eck', 'abr-100-eck', 'abr-120-eck'] },
        { name: 'Longchair', en: 'Longchair', kuerzel: ['lcl-100', 'lcl-120', 'lcr-100', 'lcr-120'] },
        { name: 'Spitzecke', en: 'Corner element', kuerzel: ['se'] },
        { name: '1-Sitzer Armlehne links und rechts (Einzelsofa)', en: 'Single seat, armrests both sides (stand-alone)',
          kuerzel: ['1alr-100', '1alr-120', '1alr-140'] }
      ],
      /* Kuerzel frueherer Links (geschaetzte Typologie) -> naechstliegendes Werksteil */
      aliase: { al: '1al-100', al1: '1al-100', al2: '1al-120', al3: '1al-140',
                ar: '1ar-100', ar1: '1ar-100', ar2: '1ar-120', ar3: '1ar-140',
                o: '1oa-100', m: '1oa-100',
                ol1: 'abl-100', ol2: 'abl-120', or1: 'abr-100', or2: 'abr-120',
                lr: 'lcr-100', ll1: 'lcl-100', ll2: 'lcl-120', lr1: 'lcr-100', lr2: 'lcr-120' },
      ruecken: { dicke: ARM },   /* Ruecken so stark wie die Armlehne (28 cm) */
      /* Einziger Fuss (laut Liste Kunststofffuss schwarz; kein Holzrahmen im Konfigurator) */
      fuss: { name: 'Fuß schwarz', hoehe: FUSS, farbe: '#1d1913' }
    }
  };
})();
