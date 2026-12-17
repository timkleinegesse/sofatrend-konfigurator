# sofatrend 3D-Konfigurator – Projektbeschreibung

Stand: 2026-12-17

## Was es ist
Eine eigene kleine Website, auf der Händler ein sofatrend-Modell in 3D aus
seinen Elementen zusammenstellen, mit Stoff, Sichtholzrahmen und Fuß versehen
und die Planung per Link teilen oder als Anfrage senden. Ohne Preise.
Pilotmodell ist Modena.

## Warum getrennt von der Website
Die Website bleibt schlank und statisch; der Konfigurator bringt eine
3D-Bibliothek (three.js, ca. 140 KB gezippt) und eigene Logik mit. Beide
greifen auf dieselbe Stoffkollektion zu; die Anfrage landet im
Kontaktformular der Website.

## Stand
- Funktionsfähiger Pilot für Modena (DE/EN), getestet auf Desktop und Mobil.
- Elemente entstehen parametrisch aus Maßen; Maße sind Platzhalter.
- Code: GitHub-Repository „sofatrend-konfigurator" (siehe README dort).

## Nächste Schritte
1. Elementmaße und Fußvarianten vom Werk (Modena) einholen.
2. Klären, ob CAD-/3D-Daten der Modelle existieren (für fotonahe Darstellung
   und für runde Modelle wie Modular).
3. Hosting festlegen (GitHub Pages, eigene Subdomain oder Unterordner).
4. Danach: weitere Modelle, beginnend mit Bellagio.
