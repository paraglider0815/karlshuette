## Why
Das Großwild gibt es heute nur auf Abruf: Es erscheint selten am Lichtungsrand (Gebiet rund 76 × 58 m), besucht die Lichtung und verschwindet im Wald. Im übrigen Wald lebt kein Tier, also hört man dort auch keines. Das Wild soll ständig im ganzen Wald unterwegs sein und nur in der Nähe zu hören und zu sehen sein, so wie die Vögel.

## What Changes
- Neues Revierwild (`src/forest.js`) im ganzen Wald mit Baumstandorten (±170 m):
  - Rehe: drei Gruppen.
  - Rotwild: ein Rudel.
  - Fuchs: einer.
  - Feldhasen: zwei.
  - Wolf: zieht nachts ab und zu durch.
- Jedes Tier hat ein Streifgebiet und einen Tagesablauf. Rehe und Rotwild sind in der Dämmerung und nachts aktiv, Fuchs und Wolf nachts, der Hase in der Dämmerung. Aktiv ziehen sie umher und äsen, sonst ruhen sie. Sie weichen Stämmen und Gebäuden aus.
- Laute am Ort des Tiers über das Hörmodell (`src/hearing.js`):
  - Rehe und Rotwild schrecken.
  - Die Füchsin bellt in Winternächten (Ranzzeit).
  - Der Wolf heult nachts.
- Kommt die Kamera zu nah, flüchtet das Tier, Reh und Rotwild mit Schrecklaut.
- Lichtungsbesuche bleiben wie bisher (Äsen, Sichern, Jagd, Mäusesprung, nie zwei Arten gleichzeitig). Ein Tier aus dem Wald läuft dafür an den Lichtungsrand und wird übergeben. Danach zieht es dort weiter, wo es die Lichtung verlassen hat.
  - Begegnungen, also ein Räuber zur Beute, entstehen nur, wenn ein passendes Tier im Wald unterwegs ist.
- Modelle gibt es nur bis etwa 90 m um die Kamera.
- Mäuse, Eichhörnchen, Finken und Bussard bleiben im Lichtungssystem.

## Impact
- `src/forest.js` (neu), `src/wildlife.js` (Übergabe, Modelle exportiert), `src/main.js`, `index.html` (Importmap), README, STATUS.
- Später können Wanderer dieselbe Schicht nutzen.
