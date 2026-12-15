## Why
Vogelrufe erklingen bisher zufällig und ohne Ort: man hört Vögel, auch wenn keiner in der Nähe ist, etwa mit der Kamera weit draußen über dem Wald. Rufe sollen von Tieren kommen, die es in der Szene wirklich gibt. Alle Tierlaute sollen mit der Entfernung leiser werden und ab einer Hörweite verstummen.

## What Changes
- Neue Vogel-Population im ganzen Wald mit Baumstandorten (±180 m, rund 13 ha): Reviere mit fester Dichte je Hektar, Singwarten auf Bäumen, bevorzugt an Waldrändern.
  - Sommer: Buchfinken, Amseln, Rotkehlchen, Kohlmeisen, Buntspechte.
  - Winter: Kohlmeisen, Rotkehlchen, Buntspechte, ein Kolkrabenpaar, das über das Gebiet streicht.
  - Ganzjährig: Waldkäuze.
- Jeder Vogel singt in Strophenfolgen mit Pausen, je nach Tageszeit (Morgenchor, Abendgesang), Jahreszeit und Regen. Ab und zu wechselt er die Singwarte und fliegt zu einem anderen Baum.
- Die Vögel sind als kleine Voxel-Modelle zu sehen. Modelle entstehen erst in Kameranähe (70 m) und werden weiter weg wieder freigegeben.
- Gemeinsames Hörmodell (`src/hearing.js`) für alle Tierlaute, also Vögel, Bussard, Eichhörnchen, Maus, Fuchs, Reh, Rothirsch und Wolf, später auch Wanderer:
  - Laut am Ort des Tiers;
  - Lautstärke etwa 1/Abstand;
  - Tiefpass, der mit der Entfernung zunimmt;
  - Panorama nach Blickrichtung;
  - stumm jenseits einer Hörweite je Art (Meise 60 m, Kauz 200 m, Wolf 1 km).
- Die bisherigen Zufallsrufe ohne Ort entfallen. Der Schneeplumps von den Ästen bleibt.

## Impact
- `src/songbirds.js` und `src/hearing.js` (neu), `src/wildlife.js` (Vogelmodell mit Farbschema exportiert), `src/audio.js` (Panorama und Tiefpass je Ruf, keine Zufallsrufe), `src/main.js`, `index.html` (Importmap), README, STATUS.
- Das Gebiet des Großwilds (heute rund 76 × 58 m am Lichtungsrand) zu vergrößern, ist eine eigene Änderung (`wild-grosses-gebiet`).
