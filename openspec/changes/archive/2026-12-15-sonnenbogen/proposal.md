## Why
Die Steuerbox zeigt eingeklappt eine Digitaluhr und den Monat. Stattdessen soll der Tag als Sonnenauf- und -untergang zu sehen sein. Der Monat entfällt.

## What Changes
- Statt der Digitaluhr ein Sonnenbogen:
  - Er zeigt den Verlauf der Sonnenhöhe über 24 Stunden mit Horizontlinie.
  - Der Tagesteil ist warm gefärbt, der Nachtteil gedämpft.
  - Ein Punkt markiert die Sonne zur aktuellen Uhrzeit. Er leuchtet am Tag und ist nachts blass.
  - Darunter stehen die Zeiten von Sonnenauf- und -untergang.
- Die genaue Uhrzeit steht beim Aufklappen neben der Tageszeit, etwa „20:14 · Abend“.
- Die Monatsanzeige entfällt.

## Impact
- `index.html` (Panel), `src/main.js` (Bogen zeichnen, Sonnenpunkt), README.

## Dazu: Sonnenzeiten korrigiert
- `src/sky.js`: Der wahre Mittag hatte die Zeitgleichung mit falschem Vorzeichen, und im Sommer fehlte die Sommerzeit. Jetzt gilt:
  - Januar: ↑ 8:10, ↓ 17:01 MEZ.
  - Juli: ↑ 5:39, ↓ 21:26 MESZ.
- Das Sommerlagerfeuer brennt deshalb 20:30–00:30 statt 19:48–23:54.
