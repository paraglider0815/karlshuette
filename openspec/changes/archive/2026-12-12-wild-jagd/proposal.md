## Why
Die Lichtung soll das Wild des Nordschwarzwalds zeigen. Die Hütte (Holzwald, Bad Rippoldsau-Schapbach) liegt im Rotwildgebiet Nordschwarzwald und zwischen den Wolfsterritorien Hornisgrinde und Enztal. Neben Reh, Fuchs, Vögeln und Eichhörnchen fehlen Mäuse, Feldhase, Rothirsch und Wolf. Treffen Räuber und Beute aufeinander, soll gejagt werden.

## What Changes
- Neue Arten:
  - Maus (Wald-/Rötelmaus): häufig, aber klein und meist in der Dämmerung oder nachts. Im Winter taucht sie nur kurz aus dem Schnee auf.
  - Feldhase: in dieser Höhenlage und in geschlossenem Wald selten.
  - Rotwild: ein Hirsch mit Geweih, zwei Hirsche oder ein Kahlwildrudel. Seltener als Rehe.
  - Wolf: sehr selten, nachts oder in der Dämmerung, mit Heulen.
- Die Häufigkeit richtet sich nach der Population: Maus > Reh > Fuchs > Rotwild > Hase ≫ Wolf.
- Jagdbeziehungen:
  - Wolf jagt Rotwild, Reh, Hase und Fuchs (Fuchs ohne Erfolg).
  - Fuchs jagt Hase und Maus (Mäusesprung).
  - Bussard jagt Maus (Stoßflug).
- Erfolgsquoten sind realistisch niedrig.
  - Große Beute wird nur außer Sicht im Wald geschlagen.
  - Eine gefangene Maus wird im Fang bzw. in den Fängen davongetragen.
- Begegnungen: Ist Beute auf der Lichtung, kann ein passender Räuber dazukommen. Nur dann treten zwei Arten gleichzeitig auf.
- Neue Laute: Wolfsheulen, Schrecken des Rotwilds, Mäusefiepen.

## Impact
- `src/wildlife.js`: Modelle, Steuerungen, Jagd.
- `src/audio.js`: neue Laute.
- `src/snowpack.js`: Schneeoberfläche für leichte Tiere.
- `src/main.js`: Anbindung.
