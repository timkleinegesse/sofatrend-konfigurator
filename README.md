# sofatrend 3D-Konfigurator

Eigenständige, rein statische Website: Händler stellen ein Modell der
sofatrend-Kollektion aus seinen Elementen zusammen, drehen es in 3D, wählen
Bezug (Stoffkollektion) und senden die Planung als
Anfrage an sofatrend. Keine Preise, kein Login. Pilot: **Modena**.

Getrenntes Projekt neben der Website (`timkleinegesse/mywebsite`); die
Anfrage führt auf deren Kontaktformular (Anliegen „Planungsanfrage").
Projektordner in OneDrive: `02 Arbeit/Sofatrend/Konfigurator`.
Live (GitHub Pages, Branch main, Wurzel): https://timkleinegesse.github.io/sofatrend-konfigurator/

## Starten

Kein Build. Ordner mit einem beliebigen Webserver ausliefern, z. B.

    python3 -m http.server 8080      # dann http://localhost:8080/

(ES-Module laden nicht per `file://`.) Englisch unter `en/`.

## Aufbau

Orientierung an gängigen Sofa-Konfiguratoren (Casarista): Startseite mit
Vorlagen und „Letzte Konfiguration fortsetzen", bildschirmfüllender
Arbeitsbereich mit 3D-Ansicht links, Schritt-Reitern rechts (Elemente ›
Bezug › Ausführung › Übersicht), Schalter „Abmessungen" für Maßlinien im
3D und fester Leiste unten mit Gesamtmaß und „Planung anfragen". „Konfiguration
teilen" und „Neu beginnen" stehen im Schritt Übersicht.

| Datei | Zweck |
|---|---|
| `index.html`, `en/index.html` | Startseite: Hero, Vorlagen, Fortsetzen, „So funktioniert es" |
| `konfigurator.html`, `en/konfigurator.html` | Arbeitsbereich |
| `assets/data/planer.js` | Elemente je Modell nach der Typen- und Preisliste des Werks (Bezeichnung, Artikel-Nr., Maße, Anschlüsse für die Anreihregeln), ein fester Fuß (kein Holzrahmen, keine Fußwahl). Fußhöhe (3 cm) geschätzt |
| `assets/data/vorlagen.js` | Vorlagen der Startseite (Zustand + Vorschaubild) |
| `assets/data/stoffe.js` | Stoffkollektion (Kopie aus der Website, Stand 2026-12) |
| `assets/img/stoffe/` | 148 Musterfotos 360 px (Kacheln) und `-gross` 1024 px (3D-Textur und Nahaufnahme im Bezug-Schritt); die großen sind aus den Website-Fotos nahtlos kachelbar gemacht (`tools/stoffe-kachelbar.py`) |
| `assets/img/vorlagen/` | Vorschaubilder, erzeugt mit `npm run vorlagen` aus dem eigenen Konfigurator |
| `assets/img/elemente/` | Kachelbilder der Elemente, erzeugt mit `npm run elemente` (tests/elemente-buehne.html) |
| `assets/js/planer-modell.js` | reine Logik: Link-Zustand, Anreihregeln (welche Elemente aneinanderpassen, offene Enden), Grundriss auch über Eck (Spitzecke, Abschlussteil quer vor der Armlehne) |
| `assets/js/planer-szene.js` | 3D-Szene mit three.js: lädt je Elementtyp den Polsterkörper (GLB), Stoff als physikalisches Material, Studio-Licht, Maßlinien; parametrischer Ersatz, falls ein GLB fehlt |
| `assets/modelle/modena/` | Polsterkörper je Elementtyp (21 GLB), erzeugt mit `tools/blender/modena.py` |
| `tools/blender/` | Blender-Skripte (bpy): `modena.py` erzeugt die GLBs aus den Maßen in `planer.js`; `render.py` rendert Freisteller der Werksvorschläge mit Stofftextur (Cycles), `nachbearbeitung.py` legt sie auf Weiß und zeichnet Maßlinien, `anordnung.mjs` exportiert die Elementpositionen dafür |
| `tools/version.mjs` | `npm run version`: hängt an CSS-/JS-Verweise und Modul-Importe `?v=<Zeitstempel>` (Cache der Browser umgehen); vor jedem Commit mit CSS-/JS-Änderungen ausführen |
| `tools/stoffe-kachelbar.py` | macht die großen Musterfotos der Website kachelbar (Ausleuchtung begradigen, Schnitt auf beste Naht, Naht überblenden) |
| `assets/js/planer.js` | Arbeitsbereich: Schritte, Leiste, Texte DE/EN |
| `assets/js/start.js` | Startseite: Vorlagen, letzte Konfiguration (localStorage) |
| `assets/js/vendor/three.min.js` | three.js 0.187 (MIT), gebündelt: Kern, OrbitControls, RoundedBoxGeometry, GLTFLoader, RoomEnvironment |
| `assets/css/` | base.css, start.css, konfigurator.css, stoffraum.css, planer.css |
| `tests/` | `npm test` (Logik und Anreihregeln), `npm run e2e` (Playwright-Rauchtest), `npm run vorlagen`, `npm run elemente` |
| `docs/` | Design und Umsetzungsplan |

Zustand steht komplett im Link: `konfigurator.html#modena/1al-120,1ar-120/rebel/onyx-169`
(Modell / Elemente / Qualität / Farbe; ältere Links mit den geschätzten Kürzeln `al1,m,lr1` und `/rahmen/gleiter` am Ende werden umgeschrieben; unzulässige Folgen werden auf den gültigen Anfang gekürzt). Die letzte Konfiguration
bleibt im Browser (localStorage) und wird auf der Startseite angeboten.

## Weitere Modelle

Je Modell ein Eintrag in `assets/data/planer.js` (Elemente mit Kürzel, Maßen,
Armlehnenseite, Longchair) und je Elementtyp ein GLB unter
`assets/modelle/<modell>/<kürzel>.glb` (Ursprung hinten links unten, x nach
rechts, y nach oben, z nach vorn; Netze `sitz`, `ruecken`, `arm_*`, `keder_*`;
ohne Material, ohne Füße). Für Modena erzeugt `tools/blender/modena.py` die
Dateien aus den Maßen:

    python -m venv venv && venv/bin/pip install bpy
    venv/bin/python tools/blender/modena.py -- tools/blender/elemente.json assets/modelle/modena

Fehlt ein GLB, baut `planer-szene.js` das Element parametrisch (gerundete Quader).

## Freisteller (Renderings)

`tools/blender/render.py` rendert die Werksvorschläge 1, 2A, 2B, 3A, 3B als
Freisteller auf transparentem Hintergrund (Bodenschatten im Alphakanal), mit dem
großen Musterfoto als Stoff (Box-Projektion, 18 cm je Kachel, Relief aus der
Helligkeit), Keder im selben Stoff, schwarzen Füßen und weichem Studiolicht.
Je Vorschlag und Stoff fünf Ansichten (Dreiviertel links, frontal, Dreiviertel
rechts, Draufsicht, Rückansicht), je Stoff vier Nahaufnahmen am Zweisitzer und
ein flaches Stoffmuster; Reihenfolge und Nummern wie in der Händlergalerie
(Segmüller), ergänzt um die Draufsicht mit Maßen.

    cd tools/blender && node anordnung.mjs anordnung.json
    venv/bin/python tools/blender/render.py -- tools/blender/anordnung.json assets/img/stoffe roh \
        --vorschlaege 2A --stoffe glory-beige-05,glory-graphite-66 --details --muster --groesse 4000 --samples 32
    python3 tools/blender/nachbearbeitung.py roh fertig

`--probe` rendert klein zum Prüfen. Ein 4000-px-Bild braucht auf vier CPU-Kernen
4 bis 7 Minuten, die Nahaufnahmen (volle Stofffläche) am längsten; mit GPU
entsprechend schneller. Die Bilder sind Maßmodelle ohne Polsterfalten; für
Händlerseiten ersetzen sie keine Studio-Renderings mit gescannten Stoffen.

## Offen

- Fußhöhe vom Werk (Typenliste nennt nur Gesamthöhe 70 und Sitzhöhe 41); Hocker, Hockerbank und Kissen aus der Typenliste sind nicht im Konfigurator; der optionale Holzrahmen (Aufpreis) wird nicht angeboten
- Originale 3D-Daten des Werks (die GLBs sind nach den Renders nachmodelliert, nicht die Werksgeometrie)
- Maßstab der Musterfotos (angenommen: 18 cm Stoffbreite je Foto) vom Werk bestätigen lassen; echte PBR-Texturen (Farbe + Normal) je Stoff wären die nächste Stufe
- Freisteller: Polsterfalten und Nähte modellieren, gescannte Stoffe (Farbe + Normal) statt Musterfoto; die großen Musterfotos (848 px) sind in den Nahaufnahmen sichtbar weich
- Hosting und Domain (z. B. GitHub Pages oder Unterordner der Website)
