## Why
Die Hütte wirkt beim Zuschauen unbewohnt. Feuer brennt, Kerze im Klo leuchtet und Fußspuren entstehen, aber niemand ist zu sehen. Wer nur beobachtet (nicht zu Fuß unterwegs ist), soll die Bewohner sehen, ohne dass sie wie echte Personen dargestellt werden.

## What Changes
- Neues Modul `src/residents.js`: zwei Hüttenbewohner als durchsichtige, leicht leuchtende Voxel-Figuren mit leicht angedeuteten Farben von Kleidung und Haut (Kopf, Rumpf, Arme, zweigliedrige Beine; Gehen, Tragen, Knien, Hände wärmen).
- Sichtbar nur im Beobachtermodus. Im Zu-Fuß-Modus sind sie ausgeblendet, ihr Tun läuft aber weiter (Fußspuren, Kerze, Feuer).
- Tätigkeiten:
  - **Holz holen**: aus der Hütte zum Holzschopf, im Schopf Holz aufnehmen, mit dem Arm voll Holz zurück. Im Winter während der Heizzeiten, im Sommer morgens.
  - **Lagerfeuer anzünden**: rechtzeitig vor Beginn des Feuers Holz im Schopf holen, zur Feuerstelle tragen, hinknien und anzünden. Während das Feuer brennt, kommen weitere Bewohner dazu, stehen am Feuer, wärmen die Hände, legen nach. Wenn es herunterbrennt, gehen alle wieder hinein.
  - **Klo**: Die Klogänge macht jetzt ein Bewohner. Die Kerze brennt, solange er im Dunkeln drin ist.
  - **Wandern**: tagsüber bei gutem Wetter brechen ein oder zwei Bewohner auf dem Erdweg auf, verschwinden im Wald und kommen nach einigen Szenenstunden zurück.
  - **Wasser holen** am Bächlein hinter der Hütte (Sommer, morgens); im Winter **Schnee im Topf** holen, um Wasser zu schmelzen (morgens, manchmal nachmittags), der Schnee wird an der Stelle weggenommen.
  - **Grillen**: wer ans Feuer kommt, bringt oft einen Stock mit Wurst mit und hält ihn ins Feuer.
  - **Sonnenbank**: bei Sonne setzen sich ein oder zwei Bewohner auf die Bank, die zur Sonne schaut (Westgiebel morgens, Ostgiebel abends, vor der Tür).
  - **Holz hacken** am Hackklotz im Schopf (mit Schlaggeräusch), danach einen Arm voll in die Hütte.
- **Wild reagiert auf die Bewohner**: es flieht vor ihnen deutlich früher als vor der Kamera (Reh 25 m, Rothirsch 32 m, Fuchs 18 m, Wolf 45 m, Hase 14 m), und Großwild kommt nicht auf die Lichtung, solange jemand draußen ist.
- **Zeit halb so schnell**: ein Szenentag dauert 960 / 360 / 100 s statt 480 / 180 / 50 s.
- Fußspuren im Schnee entstehen nur noch durch die Bewohner (keine anonymen Spaziergänge mehr).
- Konsole `__res` (Status, Tätigkeit auslösen).

## Impact
- Neu `src/residents.js`; `src/main.js` (Einbindung, Klo-Kerze, Feuerzeiten), `src/snowpack.js` (anonyme Spaziergänge abschaltbar), `index.html` (Importmap, Tempo), `src/wildlife.js` und `src/forest.js` (Flucht vor Bewohnern), `src/audio.js` und `src/hearing.js` (Holzhacken), `src/walk.js` (Bodenabfrage ohne Fußfläche), README, STATUS.
