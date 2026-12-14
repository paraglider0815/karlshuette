## Why
Die Tierrufe sind bisher synthetisch erzeugt und klingen nur annähernd echt. Probeweise sollen echte, frei lizenzierte Aufnahmen die Rufe ersetzen, umschaltbar, damit sich beides vergleichen lässt.

## What Changes
- Kurze Ausschnitte echter Aufnahmen (Wikimedia Commons, meist aus xeno-canto, Lizenz CC BY-SA bzw. frei) für Vögel und Wild: Waldkauz, Kohlmeise, Buchfink, Amsel, Rotkehlchen, Kolkrabe, Buntspecht, Gimpel, Mäusebussard, Reh, Fuchs, Rothirsch, Wolf, soweit passende Aufnahmen vorhanden sind.
- Ausschnitte: wenige Sekunden, mono, MP3, gefiltert, lautheitsangeglichen, mit Ein-/Ausblenden; je Art mehrere Varianten, wenn möglich.
- Umschalter „Aufnahmen“ im Panel (und URL-Parameter `ton=echt`/`ton=synth`); fehlt eine Aufnahme, bleibt der synthetische Ruf.
- Räumliche Wiedergabe wie bisher: Lautstärke nach Entfernung, Panorama nach Blickrichtung.
- Quellenangaben (Urheber, Lizenz, Link) in README und `sounds/CREDITS.md`, im Panel als Link.
- Die Einzeldatei bettet die Ausschnitte ein (Datengröße wächst um einige hundert KB).

## Impact
- `sounds/` (neu): Ausschnitte und `CREDITS.md`.
- `tools/make_sounds.py` (neu): Ausschnitte aus den Originalen erzeugen.
- `src/clips.js` (neu): Liste der Ausschnitte mit Quellen.
- `src/audio.js`, `src/main.js`, `index.html`, `build.py`.
