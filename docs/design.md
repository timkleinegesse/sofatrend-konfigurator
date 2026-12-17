# 3D-Planer (Pilot: Modena) – Design

## Absicht
Haendler sollen ein Modell der Kollektion aus seinen Elementen zusammenstellen,
in 3D betrachten, mit Stoff und Ausfuehrung versehen und die Planung als
Anfrage an sofatrend senden. Keine Preise, kein Login. Pilot ist Modena,
weil das Modell kantig ist und sich parametrisch glaubwuerdig darstellen laesst.

## Ziele / Nicht-Ziele
- Ziel: 3D-Ansicht (drehen, zoomen, feste Blickwinkel), Elemente anreihen,
  Stoff aus der bestehenden Kollektion als Textur, fester kleiner Metallfuss,
  Planungsuebersicht, Link teilen (Zustand in der URL), Anfrage ueber das
  bestehende Kontaktformular, englische Fassung.
- Nicht-Ziel: Preise, Warenkorb, fotorealistische Renderings, Raumplanung
  mit Waenden/Massen, weitere Modelle im Pilot.
- Anti-Ziel: externer Dienst oder CDN; die Seite bleibt statisch.

## Randbedingungen
- Elementmasse liegen nicht vor: Platzhalter in den Daten, klar markiert.
- Build-Skript (tools/) liegt nicht im Repository: Kopf-/Fusszeile werden
  aus stoff-im-raum.html uebernommen, englische Seite ebenso aus en/.
- Kontaktformular hat ein Select "anliegen"; neue Option "Planungsanfrage",
  Nachricht wird aus URL-Parametern vorbefuellt.

## Ansaetze
1. Parametrische Geometrie (three.js, gerundete Quader) – erster Stand,
   bleibt als Ersatz, wenn ein GLB fehlt.
2. GLB-Modelle je Elementtyp im selben Viewer – gewaehlt (2026-12), nach den
   Werks-Renders in Blender (bpy-Skript) nachmodelliert: Kissenwoelbung,
   Kantenrundung, Kedernaht. Stoff als MeshPhysicalMaterial mit Sheen,
   Raumumgebung (RoomEnvironment) als Fuelllicht. Stossseiten zwischen
   Elementen sind flach (nur 0,4 cm Fase, keine Woelbung), damit die
   Garnitur geschlossen wirkt; Rundung nur an freien Enden und Armlehnen.
   Rueckenkoerper so stark wie die Armlehne (30 cm, Werksangabe: gleich
   stark, etwas breiter als in den Renders geschaetzt), durchgehend vom Boden bis zur Oberkante
   (Rueckseite eine Flaeche wie im Render), vorn 2,4 cm gewoelbt; der
   Sitzkoerper laeuft darunter hinein.
3. Branchendienst (pCon/Roomle) – verworfen: Lizenz, Fremdoptik.

## Entschieden
- three.js als lokale Kopie unter assets/js/vendor/, nur auf der
  Planer-Seite geladen (ES-Module).
- Daten: assets/data/planer.js mit Modell "modena": Elemente (Typ, Masse,
  Armlehne links/rechts, Longchair-Tiefe), ein fester Fuss (laut Werk kein
  Sichtholzrahmen, nur der kleine Metallfuss).
- Zustand im Hash: #modena/<elemente>/<qualitaet>/<farbe> (aeltere Links mit
  /<rahmen>/<fuss> am Ende werden weiter gelesen)
  Elemente als Kuerzel-Liste, z. B. al1,m,lr1 (Armlehne links S, Mittelelement,
  Longchair rechts S). Alte Kuerzel al, ar, o, lr werden umgeschrieben.
- Seite planer.html (de) und en/planer.html; UI-Texte wie in stoffraum.js
  ueber Tabelle DE->EN.
- Layout wie "Stoff im Raum": links Ansicht, rechts Steuerung in drei
  Schritten (Elemente, Bezug, Ausfuehrung), darunter Uebersicht und Buttons.

## Dem Bauenden ueberlassen
Lichtsetzung, Kissenform, Fussform, Kamerawinkel, Mobile-Details.

## Farbe und Struktur (2026-12)
- Ziel: der Kunde erkennt Farbe und Struktur des Stoffs. Dafuer drei Dinge:
  neutrale Farbkette (Khronos-PBR-Neutral-Tonemapping, neutralweisses Licht,
  neutraler Grauverlauf als Buehne: oben #ececec, unten #c6c6c6, Boden nur
  Schattenfaenger, kein Nebel mehr, der den Stoff aufhellte), grosse kachelbare
  Musterfotos (1024 px) als Textur, und die Nahansicht (Blick "Nahansicht"
  auf die vordere Ecke aus ca. 1,3 m) plus das grosse Musterfoto im
  Bezug-Schritt. In der Gesamtansicht ist Stoffstruktur physikalisch nicht
  darstellbar (ein Faden ist kleiner als ein Bildpunkt).
- Keder in der Mittelfarbe des Stoffs, Glanz (Sheen) in der Stofffarbe.

