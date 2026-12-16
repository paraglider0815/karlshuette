## Why
Die Zeit läuft dem Nutzer noch zu schnell, die Kamera fährt zu schnell von Ort zu Ort, und der Bach ist zu laut.

## What Changes
- Die Szenenzeit läuft nochmals halb so schnell: Ein Tag dauert 1920 / 720 / 200 s (langsam / normal / schnell) statt 960 / 360 / 100 s. Eine Szenenstunde dauert damit 30 s.
- Die Kamerafahrt fährt deutlich langsamer zwischen den Orten:
  - Fahrt höchstens 1,2 m/s statt 3,5 m/s;
  - Drehung höchstens 0,1 rad/s (etwa 6 °/s) statt 0,22 rad/s;
  - Neigung höchstens 0,06 rad/s, Abstand höchstens 1 m/s;
  - weicheres Anfahren.

- Der Bach ist halb so laut (Verstärkung der Aufnahme 2,6 → 1,3).

## Abgleich
- residents · „Zeittempo“: MODIFIED (neue Werte).
- camera-ui · „Kamerafahrt“: MODIFIED (höchstens etwa 7 °/s statt 15 °/s).
- Bewohner: Sie gehen weiter in echter Zeit. Ihre Wege kosten damit halb so viele Szenenstunden, und Klo- und Holzgänge wirken zeitlich glaubwürdiger. Der Vorlauf des Feuermachers rechnet mit dem aktuellen Tempo und passt sich von selbst an.
- Wetter, Schnee, Eis und Tiere laufen in Szenenzeit bzw. Echtzeit wie bisher; es gibt keinen Konflikt.

## Impact
- `index.html` (Tempo-Knöpfe), `src/main.js` (Standardtempo, Kamera-Grenzen), `src/audio.js` (Bachpegel), README, STATUS.
