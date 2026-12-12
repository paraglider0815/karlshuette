## Why
Der Schwarzwaldwinter soll echter wirken. Zwei typische Erscheinungen fehlen: Raureif bei Nebel und Frost sowie die Inversion mit Nebelmeer im Tal und Sonne oben. Außerdem bleibt Schnee bisher immer frischer Neuschnee. Echter Schnee setzt sich, wird nach Tauen und Frost zu Harsch und wird mit der Zeit grau.

## What Changes
- Raureif:
  - wächst bei Nebel und Frost an Bäumen, Zäunen, Wänden und Kanten, vor allem auf der Windseite; in klaren Frostnächten etwas Reif;
  - fällt bei Sonne, Tauwetter oder Wind ab, bei Wind sichtbar als Eisstaub.
- Inversion (neue Wetterlage, Knopf „Inversion“):
  - unten im Tal liegt ein Nebelmeer, aus dem die Höhenzüge ragen;
  - an der Hütte scheint die Sonne, die Luft ist klar (Fernsicht), oben ist es milder als sonst bei klarem Himmel;
  - im Sommer nur als Talnebel am Morgen.
- Schnee altert:
  - Neuschnee setzt sich in Stunden bis Tagen (Höhe nimmt ab, ohne zu tauen);
  - nach Tauen oder Regen und anschließendem Frost entsteht Harsch: glänzt und glitzert in der Sonne, knirscht beim Gehen härter, man sinkt kaum ein, leichte Tiere laufen obenauf; Neuschnee deckt ihn zu;
  - Altschnee wird mit der Zeit grau, unter Bäumen durch Nadeln und Rindenstücke stärker; Neuschnee deckt das zu.
- Statuszeile zeigt Schneezustand (Pulver, gesetzt, Harsch, Altschnee) und Raureif.

## Impact
- `src/weather.js`: Raureif, Wetterlage Inversion, Shader.
- `src/fogsea.js` (neu): Nebelmeer.
- `src/snowpack.js`: Setzung, Harsch, Verschmutzung, Glitzern.
- `src/walk.js`, `src/audio.js`, `src/wildlife.js`: Einsinken, Schrittgeräusch, Tiere auf Harsch.
- `src/main.js`, `index.html`: Anbindung, Knopf, Statuszeile.
