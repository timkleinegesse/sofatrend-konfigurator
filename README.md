# sofatrend 3D-Konfigurator

Eigenständige, rein statische Website: Händler stellen ein Modell der
sofatrend-Kollektion aus seinen Elementen zusammen, drehen es in 3D, wählen
Bezug (Stoffkollektion), Sichtholzrahmen und Fuß und senden die Planung als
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

| Datei | Zweck |
|---|---|
| `index.html`, `en/index.html` | Seite DE/EN, Kopf und Fuß |
| `assets/data/planer.js` | Elemente je Modell mit Maßen. **Maße und Fußvarianten sind Platzhalter**, vom Werk zu bestätigen |
| `assets/data/stoffe.js` | Stoffkollektion (Kopie aus der Website, Stand 2026-12) |
| `assets/img/stoffe/` | 148 Musterfotos 360 px, als Textur genutzt |
| `assets/js/planer-modell.js` | reine Logik: Link-Zustand, Anordnung, Hinweise (ohne DOM) |
| `assets/js/planer-szene.js` | 3D-Szene mit three.js, Elemente parametrisch aus gerundeten Quadern |
| `assets/js/planer.js` | Oberfläche, Texte DE/EN |
| `assets/js/vendor/three.min.js` | three.js 0.187 (MIT), gebündelt: Kern, OrbitControls, RoundedBoxGeometry |
| `assets/css/` | base.css (Grundlage), stoffraum.css (Bedienelemente), planer.css |
| `tests/` | `npm test` (Logik, node --test) und `npm run e2e` (Playwright-Rauchtest) |
| `docs/` | Design und Umsetzungsplan |

Zustand steht komplett im Link: `#modena/al,o,lr/rebel/onyx-169/rahmen/gleiter`
(Modell / Elemente / Qualität / Farbe / Rahmen / Fuß).

## Weitere Modelle

Je Modell ein Eintrag in `assets/data/planer.js` (Elemente mit Kürzel, Maßen,
Armlehnenseite, Longchair). Kantige Modelle funktionieren parametrisch;
runde oder Funktionsmodelle (Modular, Bellagio) brauchen echte 3D-Modelle
(GLB) je Element, die in `planer-szene.js` an die Stelle von `baueElement`
treten.

## Offen

- Elementmaße und Fußvarianten vom Werk
- CAD-/3D-Daten des Werks für GLB-Modelle (Frage an sofatrend)
- Kachelbare Stofftexturen (die Musterfotos zeigen ein leichtes Raster)
- Hosting und Domain (z. B. GitHub Pages oder Unterordner der Website)
