/* ==========================================================================
   Planer-Daten: Modelle mit anreihbaren Elementen fuer den 3D-Planer.

   Typologie der Modena nach den 3D-Renders des Herstellers (OneDrive,
   Konfigurator/3D/Modena): 15 Einzeltypen.
     - Mittelelement (ohne Armlehne)
     - Element mit Armlehne links / rechts, je 3 Breiten (S, M, L)
     - Offener Abschluss links / rechts, je 2 Breiten (Sitz laeuft seitlich
       ueber die Rueckenlehne hinaus)
     - Longchair mit Armlehne links / rechts, je 2 Breiten (Armlehne nur auf
       der normalen Tiefe, Sitz laeuft nach vorne weiter)

   ACHTUNG: Alle Masse (cm) sind SCHAETZUNGEN aus den Renders. Verhaeltnisse
   der Breiten zueinander sind gemessen, der absolute Massstab ist ueber eine
   angenommene Sitzhoehe von 40 cm abgeleitet (Mittelelement = 100 cm). Vor
   Freischaltung mit der Typenliste des Werks abgleichen. Aus den Front- und
   Rueckansichten der Kombis: Armlehne und Ruecken gleich stark, laut Werk
   etwas breiter als in den Renders geschaetzt (hier 28 cm), Rueckenplatte nur
   ca. 0,3 cm von der Elementkante eingerueckt (Platten benachbarter Elemente
   stossen aneinander), Oberkante Ruecken/Armlehne ca. 34 cm ueber dem Sitz. Fussvarianten und
   Sichtholzrahmen sind auf den Renders nicht zu sehen (dort nur schwarze
   Gleiter, kein Rahmen).

   Kuerzel (im Link gespeichert, nicht aendern):
     m        Mittelelement
     al1-3    Armlehne links S/M/L          ar1-3  Armlehne rechts S/M/L
     ol1-2    offener Abschluss links S/L   or1-2  offener Abschluss rechts S/L
     ll1-2    Longchair links S/L           lr1-2  Longchair rechts S/L
   Alte Kuerzel aus frueheren Links: al, ar, o, lr (siehe aliase).

   Felder je Element:
     breite, tiefe        Aussenmass
     hoehe                Oberkante Rueckenlehne/Armlehne ohne Fuss
     sitzhoehe            Oberkante Sitz ohne Fuss
     arm                  'links' | 'rechts' | null
     armBreite, armTiefe  Armlehne (Tiefe < tiefe beim Longchair)
     ruecken              [x, breite] der Rueckenlehne, x ab linker Kante
     ende                 'links' | 'rechts' | null: gehoert an dieses Ende
     longchair            Sitz tiefer als die Reihe
   ========================================================================== */

(typeof window !== 'undefined' ? window : globalThis).SOFATREND_PLANER = (() => {
  const H = { hoehe: 74, sitzhoehe: 40 };
  const T = 105, LC = 160, ARM = 28, RAND = 0.3;   /* Armlehne und Ruecken gleich stark; Rueckenplatten stossen fast buendig */
  const el = (name, breite, tiefe, arm, ruecken, ende, longchair) =>
    Object.assign({ name, breite, tiefe, arm, armBreite: arm ? ARM : 0, armTiefe: arm ? T : 0,
                    ruecken, ende, longchair: !!longchair, bild: null }, H);
  const armL = (name, b, t, lc) => el(name, b, t, 'links',  [ARM, b - ARM - RAND], 'links',  lc);
  const armR = (name, b, t, lc) => el(name, b, t, 'rechts', [RAND, b - ARM - RAND], 'rechts', lc);

  return {
    modena: {
      name: 'Modena',
      seite: 'https://timkleinegesse.github.io/mywebsite/modell-modena.html',
      standard: ['al1', 'm', 'lr1'],
      elemente: {
        m:   el('Mittelelement', 100, T, null, [RAND, 100 - 2 * RAND], null),
        al1: armL('Armlehne links S', 125, T), al2: armL('Armlehne links M', 145, T), al3: armL('Armlehne links L', 165, T),
        ar1: armR('Armlehne rechts S', 125, T), ar2: armR('Armlehne rechts M', 145, T), ar3: armR('Armlehne rechts L', 165, T),
        /* offener Abschluss: Ruecken sitzt am geschlossenen Ende, Sitz laeuft ca. 42 cm ueber */
        ol1: el('Offener Abschluss links S',  140, T, null, [140 - RAND - 97, 97], 'links', false),
        ol2: el('Offener Abschluss links L',  160, T, null, [160 - RAND - 116, 116], 'links', false),
        or1: el('Offener Abschluss rechts S', 140, T, null, [RAND, 97], 'rechts', false),
        or2: el('Offener Abschluss rechts L', 160, T, null, [RAND, 116], 'rechts', false),
        ll1: armL('Longchair links S', 125, LC, true), ll2: armL('Longchair links L', 145, LC, true),
        lr1: armR('Longchair rechts S', 125, LC, true), lr2: armR('Longchair rechts L', 145, LC, true)
      },
      /* Kacheln im Schritt Elemente, gruppiert */
      gruppen: [
        { name: 'Mit Armlehne', kuerzel: ['al1', 'al2', 'al3', 'ar1', 'ar2', 'ar3'] },
        { name: 'Mittelelement', kuerzel: ['m'] },
        { name: 'Offener Abschluss', kuerzel: ['ol1', 'ol2', 'or1', 'or2'] },
        { name: 'Longchair', kuerzel: ['ll1', 'll2', 'lr1', 'lr2'] }
      ],
      aliase: { al: 'al1', ar: 'ar1', o: 'm', lr: 'lr1' },
      /* Rueckenlehne: niedrige, duenne Platte auf dem Sitzblock */
      ruecken: { dicke: ARM },   /* Ruecken so stark wie die Armlehne */
      /* Sichtholzrahmen: umlaufende Sockelkante (optional, auf den Renders nicht zu sehen) */
      rahmen: { hoehe: 5, farbe: '#6e5438' },
      /* Fussvarianten: PLATZHALTER, Renders zeigen nur schwarze Gleiter */
      fuesse: [
        { slug: 'gleiter', name: 'Gleiter schwarz', hoehe: 2, farbe: '#1d1a17', form: 'gleiter' },
        { slug: 'metall',  name: 'Metallfuß schwarz', hoehe: 8, farbe: '#1d1913', form: 'zylinder' }
      ]
    }
  };
})();
