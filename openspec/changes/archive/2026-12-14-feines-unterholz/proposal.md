## Why
Das Unterholz (Farne, Brombeere, Weidenröschen, Heidelbeere, Gräser, Blumen) steckt im 25-cm-Gitter der Detailwelt und wirkt blockig. Hütte, Nebengebäude und Tiere haben schon 12,5 cm.

## What Changes
- Unterholz als eigene Pflanzenmodelle im 12,5-cm-Raster: je Art mehrere Varianten, per Instancing tausendfach in die Szene gesetzt (gedreht, leicht getönt).
- Arten: Adlerfarn, Rippenfarn, Brombeere, Weidenröschen, Heidelbeere, Grasbüschel, Blumen, Lupinen (Sommer), dürres Gras (Winter).
- Standorte wie bisher (Freiflächen um Wege, Hütte, Feuerstelle, Holzpolter bleiben frei).
- Jahreszeit über eigene Varianten (Sommer/Winter), Schnee auf den Pflanzen wie bei den Instanz-Bäumen, Wind über den Shader-Baustein.
- Junge Bäume und Totholz bleiben im 25-cm-Gitter.
- Vorher-nachher-Vergleich mit festen Ansichten und Messwerten (`vergleich/`). Ist die Verbesserung nicht deutlich, bleibt v1.4.

## Impact
- `src/undergrowth.js` (neu), `src/world.js`, `src/main.js`, `index.html` (Importmap), README.
