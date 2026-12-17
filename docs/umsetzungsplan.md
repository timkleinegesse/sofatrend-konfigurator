# 3D-Planer (Pilot Modena) – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seite "Planer", auf der Haendler Modena-Elemente in 3D anreihen, Stoff und Ausfuehrung waehlen, die Planung teilen und als Anfrage senden.

**Architecture:** Reine Logik (Hash-Zustand, Anordnung der Elemente, Gesamtmasse) liegt in einem ES-Modul ohne DOM und wird mit `node --test` geprueft. Die 3D-Darstellung (three.js, parametrische gerundete Quader) und die Bedienoberflaeche liegen in einem zweiten Modul, das nur auf der Planer-Seite laedt. Daten je Modell in `assets/data/planer.js`.

**Tech Stack:** Vanilla JS (ES-Module), three.js 0.187 lokal, node:test, Playwright fuer Rauchtest und Screenshot.

**Spec:** docs/superpowers/specs/2026-12-17-3d-planer-design.md

## Global Constraints
- Kein CDN, kein externer Dienst; three.js liegt unter `assets/js/vendor/`.
- Keine Preise. UI-Texte Deutsch im Code, Englisch ueber Tabelle (Muster: stoffraum.js).
- Bildpfade relativ zur Seite wie in stoffraum.js (ASSETS aus dem Stylesheet-Pfad).
- Zustand im Hash: `#modena/<el>,<el>,.../<qualitaet>/<farbe>/<rahmen>/<fuss>`.
- Elementmasse sind Platzhalter, im Datenfile als solche kommentiert.

## Review Focus
- Ungueltiger Hash (fremdes Kuerzel, fehlende Felder) → Standardplanung, kein Absturz. (Task 2 Test)
- Leere Elementliste → Ansicht leer, Uebersicht "Keine Elemente", Anfrage-Button inaktiv. (Task 2/4)
- Stoff/Farbe aus Hash existiert nicht → erste Qualitaet, erste Farbe. (Task 2 Test)
- WebGL nicht verfuegbar → Hinweistext statt leerer Flaeche. (Task 3)
- Longchair rechts an Position links von einem anderen Element → erlaubt, aber Hinweis in Uebersicht. (Task 2 Test)

---

### Task 1: three.js lokal ablegen
**Files:** Create `assets/js/vendor/three.module.min.js`, `assets/js/vendor/OrbitControls.js`
- [ ] `npm pack three@0.187.0` im Scratchpad, `build/three.module.min.js` und `examples/jsm/controls/OrbitControls.js` kopieren; Import in OrbitControls auf `./three.module.min.js` umbiegen.
- [ ] Pruefen: `node -e "import('./assets/js/vendor/three.module.min.js').then(m=>console.log(m.REVISION))"` gibt `187`.
- [ ] Commit.

### Task 2: Daten und reine Logik
**Files:** Create `assets/data/planer.js`, `assets/js/planer-modell.js`, `tests/planer-modell.test.mjs`
**Interfaces (Produces):**
- `window.SOFATREND_PLANER = { modena: { name, elemente: { al:{...}, ar:{...}, o:{...}, lr:{...} }, fuesse: [...], rahmen: {hoehe} } }` – jedes Element `{ name, breite, tiefe, hoehe, sitzhoehe, armlehne: 'links'|'rechts'|null, longchair: bool }` in cm.
- `parseHash(hash, daten, stoffe) -> { modell, elemente: string[], qualitaet, farbe, rahmen: bool, fuss }`
- `serialisiere(zustand) -> string` (Hash ohne `#`)
- `anordnung(zustand, daten) -> { teile: [{ kuerzel, x, breite, tiefe }], gesamtBreite, gesamtTiefe, hinweise: string[] }` – Elemente von links nach rechts, x = linke Kante in cm.
- Standardplanung: `['al','o','lr']`, erste Qualitaet/Farbe aus SOFATREND_STOFFE, rahmen true, fuss erster Eintrag.
- [ ] Tests schreiben (Round-Trip parse/serialisiere; ungueltiges Kuerzel wird verworfen; leere Liste erlaubt; unbekannter Stoff → erster; anordnung: x-Summen und Gesamtbreite; Longchair nicht am rechten Ende → Hinweis).
- [ ] `node --test tests/` → FAIL.
- [ ] Implementieren; Modul ohne DOM-Zugriff, Daten als Parameter.
- [ ] `node --test tests/` → PASS. Commit.

### Task 3: 3D-Szene
**Files:** Create `assets/js/planer-szene.js`
**Interfaces:** `erzeugeSzene(container, assetsPfad) -> { setze(anordnung, zustand, daten, stoffBildUrl), blick(name) , dispose() }`; `blick` in `'front'|'perspektive'|'oben'`.
- [ ] Element als Gruppe aus gerundeten Quadern: Sockel (Rahmen an: Holzfarbe, sonst Stofffarbe), Korpus, Sitzkissen, Rueckenkissen, Armlehne je Seite, Longchair als verlaengerte Sitzflaeche; Fuesse als kleine Zylinder.
- [ ] Stoff als `TextureLoader`-Textur vom `-gross.webp`, RepeatWrapping, Wiederholung nach Elementmasse.
- [ ] Boden, Wand, Hemisphere+Directional Light, Schatten weich; OrbitControls mit Grenzen; `ResizeObserver`.
- [ ] Kein WebGL → `container.textContent` Hinweis, Rueckgabe mit leeren Funktionen.
- [ ] Commit.

### Task 4: Oberflaeche und Seite
**Files:** Create `assets/js/planer.js`, `planer.html`, `en/planer.html`; Modify `assets/css/site.css`, `kontakt.html`, `en/kontakt.html`, `sitemap.xml`, Navigation/Footer-Links in stoffe.html und stoff-im-raum.html (de/en), `assets/data/modelle.js` nicht anfassen.
- [ ] planer.html aus stoff-im-raum.html ableiten; `<div id="planer">`; Skripte: stoffe.js, planer.js (Daten), `type="module"` planer.js.
- [ ] UI: Schritt 1 Elemente (Kacheln hinzufuegen, Liste mit Pfeil links/rechts und Entfernen), Schritt 2 Bezug (Qualitaet, Farbfelder wie stoffraum), Schritt 3 Ausfuehrung (Rahmen an/aus, Fuss), Blickwinkel-Buttons, Uebersicht (Elemente, Gesamtbreite x Tiefe, Stoff, Hinweise), Buttons "Planung anfragen" (Link auf kontakt.html?anliegen=Planungsanfrage&planung=<hash>) und "Link kopieren".
- [ ] kontakt.html: Option "Planungsanfrage"; kleines Inline-Skript liest `anliegen` und `planung` aus der URL und befuellt Select und Nachricht.
- [ ] CSS im Stil der sr-Klassen (Praefix `pl-`).
- [ ] Englisch: en/planer.html, Textabelle EN im Modul.
- [ ] Rauchtest `tests/planer.e2e.mjs` (Playwright, lokaler Server): Seite laedt, Canvas vorhanden, Hinzufuegen aendert Uebersicht, Hash aendert sich, Screenshot nach Scratchpad.
- [ ] Commit.

### Task 5: Verifikation
- [ ] `node --test tests/`, Rauchtest, Screenshot pruefen (Desktop 1280 und Mobil 390).
- [ ] Push auf `claude/sleepy-darwin-yk6n2k`.
