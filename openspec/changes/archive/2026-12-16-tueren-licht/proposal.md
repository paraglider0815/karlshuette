## Why
Die Bewohner gehen bisher durch geschlossene Türen hinein und hinaus. Das Licht der Hütte ist nur ein Schalter für alle Fenster: Erdgeschoss und Dachboden leuchten immer gleichzeitig.

## What Changes
- Hüttentür (geht nach innen auf) und Klotür (nach außen) werden eigene, drehbare Teile. Bewohner öffnen sie beim Hinaus- und Hineingehen, danach fallen sie zu (Knarren, Zuschlagen). Im Zu-Fuß-Modus bleiben sie zu, weil man die Bewohner dort nicht sieht.
- Licht im Erdgeschoss (EG) und im Dachboden (OG) getrennt:
  - eigener Tagesplan je Geschoss: EG abends ab der Dämmerung bis zur Schlafenszeit und morgens; OG kurz vor dem Schlafengehen, ab und zu abends für eine Weile und morgens beim Aufstehen; Schlafenszeit und Aufstehen schwanken von Tag zu Tag;
  - eigenes Fensterglas für die Giebelfenster oben, eigene Lampe im Dachboden, Lichtkegel aus den oberen Giebelfenstern;
  - durch die Deckenluke über der Treppe fällt Licht: vom Dachboden nach unten auf Treppe und Boden, vom EG nach oben in den Dachboden.

## Impact
- `src/hut.js` (Tür und Luke als Anker), `src/outbuildings.js` (Klotür), `src/main.js` (Türteile, Lichtplan, Lichter), `src/residents.js` (Türen benutzen), `src/audio.js` und `src/hearing.js` (Türgeräusche), README, STATUS.
