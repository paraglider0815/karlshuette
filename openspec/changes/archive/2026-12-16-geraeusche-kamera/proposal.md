## Why
- Die Bewohner bewegen sich lautlos.
- Für Rufe mit echter Aufnahme gibt es noch eine zweite, synthetische Fassung samt Umschalter. Das ist überflüssig, und die Synthese klingt schlechter.
- Die Kamerafahrt schwenkt an manchen Übergängen schnell (bis etwa 140 °/s). Sie zeigt außerdem feste Orte, auch wenn gerade Menschen oder Tiere zu sehen wären.

## What Changes
- Bewohner machen Geräusche, räumlich und nach Entfernung wie Tierlaute, nur beim Beobachten:
  - Schritte: Schnee als Aufnahme, Harsch, Boden;
  - Holzscheite beim Aufnehmen und Ablegen, Schneeschaufeln in den Topf, Brutzeln beim Grillen, Wasserschöpfen;
  - dazu die vorhandenen Geräusche Hacken und Türen.
- Synthesen für Rufe mit Aufnahme entfernt: Waldkauz, Meise, Buchfink, Amsel, Kolkrabe, Specht, Gimpel/Fink, Bussard, Fuchs, Wolf, Schritte im Schnee und Bach. Umschalter „🎙“ und `?ton=` entfernt.
- Kamerafahrt als Regie:
  - Ist eine Person oder ein Tier zu sehen, fährt die Kamera dorthin, umkreist das Motiv langsam und folgt ihm; sonst fährt sie die bisherigen Stationen an.
  - Drehung, Neigung, Abstand und Fahrt sind auf langsame Höchstgeschwindigkeiten begrenzt (Drehung 0,22 rad/s).
  - Der Blickwinkel ist der nächstliegende mit freier Sicht.
  - Der Anflug dreht sich nicht mehr.

## Impact
- `src/audio.js`, `src/hearing.js`, `src/residents.js`, `src/main.js` (Regie, Sichtprüfung, Schritte), `index.html` (Knopf entfernt), README, STATUS.
