/* ==========================================================================
   Planer-Daten: Modelle mit anreihbaren Elementen fuer den 3D-Planer.

   ACHTUNG: Alle Masse sind PLATZHALTER (cm) und muessen vom Werk bestaetigt
   werden, bevor die Seite freigeschaltet wird. Ebenso die Fussvarianten.
   Elementliste je Modell entspricht assets/data/modelle.js.

   Kuerzel (im Link gespeichert, nicht aendern):
     al  1-Sitzer mit Armlehne links      ar  1-Sitzer mit Armlehne rechts
     o   1-Sitzer ohne Armlehne           lr  Longchair rechts
   ========================================================================== */

(typeof window !== 'undefined' ? window : globalThis).SOFATREND_PLANER = {
  modena: {
    name: 'Modena',
    seite: 'https://timkleinegesse.github.io/mywebsite/modell-modena.html',
    standard: ['al', 'o', 'lr'],
    /* Hoehe = Rueckenhoehe ohne Fuss, Sitzhoehe = Oberkante Sitzkissen ohne Fuss */
    elemente: {
      al: { name: '1-Sitzer mit Armlehne links',  breite: 112, tiefe: 108, hoehe: 68, sitzhoehe: 40, armlehne: 'links',  armBreite: 27, longchair: false },
      ar: { name: '1-Sitzer mit Armlehne rechts', breite: 112, tiefe: 108, hoehe: 68, sitzhoehe: 40, armlehne: 'rechts', armBreite: 27, longchair: false },
      o:  { name: '1-Sitzer ohne Armlehne',       breite: 85,  tiefe: 108, hoehe: 68, sitzhoehe: 40, armlehne: null,     armBreite: 0,  longchair: false },
      lr: { name: 'Longchair rechts',             breite: 112, tiefe: 170, hoehe: 68, sitzhoehe: 40, armlehne: 'rechts', armBreite: 27, longchair: true }
    },
    reihenfolge: ['al', 'o', 'ar', 'lr'],
    /* Sichtholzrahmen: umlaufende Sockelkante (optional) */
    rahmen: { hoehe: 5, farbe: '#6e5438' },
    /* Fussvarianten: PLATZHALTER */
    fuesse: [
      { slug: 'gleiter', name: 'Gleiter, versenkt', hoehe: 2, farbe: '#2b2622', form: 'gleiter' },
      { slug: 'metall',  name: 'Metallfuß schwarz', hoehe: 8, farbe: '#1d1913', form: 'zylinder' }
    ]
  }
};
