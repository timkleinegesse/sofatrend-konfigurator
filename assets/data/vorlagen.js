/* Vorlagen ("Beliebte Zusammenstellungen") fuer die Startseite: die
   Vorschlaege aus der Typenliste des Werks (1, 2A, 2B, 3A, 3B) und eine
   Ecke mit Spitzecke.
   hash = Zustand des Konfigurators (modell/elemente/qualitaet/farbe), bild = Vorschaubild unter assets/img/vorlagen/ */
(typeof window !== 'undefined' ? window : globalThis).SOFATREND_VORLAGEN = [
  { slug: 'zweisitzer', name: 'Zweisitzer (Vorschlag 1)', en: 'Two-seater (suggestion 1)',
    hash: 'modena/1al-120,1ar-120/rebel/onyx-169', bild: 'zweisitzer.webp' },
  { slug: 'longchair-rechts', name: 'Longchair rechts (Vorschlag 2A)', en: 'Longchair right (suggestion 2A)',
    hash: 'modena/1al-120,lcr-120/glory/natural-01', bild: 'longchair-rechts.webp' },
  { slug: 'longchair-links', name: 'Longchair links (Vorschlag 2B)', en: 'Longchair left (suggestion 2B)',
    hash: 'modena/lcl-120,1ar-120/rhythm/clay-84', bild: 'longchair-links.webp' },
  { slug: 'ecke-rechts', name: 'Ecke mit Abschlussteil rechts (Vorschlag 3A)', en: 'Corner with end section right (suggestion 3A)',
    hash: 'modena/1al-120,1ar-120,abr-100-eck/rebel/forest-162', bild: 'ecke-rechts.webp' },
  { slug: 'ecke-links', name: 'Ecke mit Abschlussteil links (Vorschlag 3B)', en: 'Corner with end section left (suggestion 3B)',
    hash: 'modena/abl-100-eck,1al-120,1ar-120/cayenne/anthracite-67', bild: 'ecke-links.webp' },
  { slug: 'spitzecke', name: 'Große Ecke mit Spitzecke', en: 'Large corner with corner element',
    hash: 'modena/1al-120,1oa-120,se,1ar-120/glory/thyme-206', bild: 'spitzecke.webp' }
];
