## Why
Die Bäume sollen detaillierter aussehen.

## Ausgangslage
- **Nahe Bäume** (bis 30 m um die Hütte, in der Detailwelt): Voxel 25 cm, eigene Form je Baum.
- **Instanzbäume** (übriger Wald): 11 Varianten (6 Fichte, 2 Weißtanne, 2 Buche, 1 Birke) in drei Detailstufen nach Kameraabstand: 50 cm bis 65 m, 1 m bis 140 m, 2 m darüber.
- **Vorhanden:**
  - Kronenansatz mit kahlen unteren Stämmen, Aststummel, Bartflechten, Moos am Stammfuß;
  - Schnee auf den Ästen, Raureif, Biegen im Wind;
  - Weißtanne mit silbergrauer Rinde und Astetagen, Buchen mit rostbraunem Winterlaub, Birken am Rand.

## What Changes (Vorschlag, je nach Antworten)
1. **Feinere nahe Bäume:** Voxel 12,5 cm wie bei Schopf, Klo und Unterholz, zunächst für Bäume bis etwa 15 m um die Hütte, sonst 25 cm.
2. **Feinere erste Instanzstufe:** 25 cm bis etwa 40 m Kameraabstand, danach 50 cm, 1 m, 2 m.
3. **Mehr Gestalt je Art:**
   - Fichte: hängende Zweige (Behang), Zapfen in der Spitze, schuppige rotbraune Rinde, unregelmäßige Kronenränder;
   - Weißtanne: waagrechte, flache Astetagen, aufrechte Zapfen, Storchennest-Wipfel bei alten Bäumen;
   - Buche: glatte, graue Rinde mit Flecken, verzweigte Krone mit sichtbaren Ästen, im Winter kahle Feinzweige mit Restlaub;
   - Birke: weiße Rinde mit schwarzen Querstreifen, unten rissige dunkle Borke, hängende Zweige;
   - alle: sichtbare Wurzelanläufe am Stammfuß, abgebrochene Äste, unterschiedlich dicke Stämme.
4. **Mehr Varianten** (z. B. 16 statt 11), damit sich der Wald weniger wiederholt.

## Abgleich mit den bestehenden Anforderungen
| Anforderung | Bezug | Lösung |
|---|---|---|
| vegetation · „Baum-Detailgrad nach Kamera“ (50 cm / 1 m / 2 m) | Punkt 2 fügt eine feinere Stufe hinzu | MODIFIED: 25 cm / 50 cm / 1 m / 2 m (je nach Antwort) |
| vegetation · Mischwald, Kronenansatz, Moos, Flechten | wird verfeinert, nicht ersetzt | Bestehende Merkmale bleiben |
| snowpack · Schnee auf den Bäumen, Raureif (Shader über Mesher-Attribute) | Neue Formen müssen die Attribute weiter liefern | Die Attribute `aSnw` und Fußpunkt werden in den neuen Formen mitgeführt |
| walk-mode · Kollision mit Stämmen | Dickere bzw. andere Stämme | Kollisionszylinder aus der neuen Stammdicke |
| Kamera-Regie · Sichtprüfung gegen nahe Bäume | Feinere Gitter | Die Prüfung liest das neue Gitter, nur Rechenzeit |
| Bildrate 60 fps, Ladezeit | Mehr Voxel und Dreiecke | Messen; Budget siehe Frage 3 |

## Offene Fragen (beantwortet, siehe Entscheidungen)
1. **Was stört am meisten:** die Auflösung (zu grob, zu klotzig) oder die Gestalt (Äste, Rinde, Zapfen, Wurzeln)? Oder beides?
2. **Wo:** nur die Bäume um die Hütte und die Lichtung, oder auch der weitere Wald?
3. **Leistung:** Wie viel längere Ladezeit wäre in Ordnung (heute ist die Szene am Desktop nach etwa 2 s bereit), und auf welchen Geräten soll es flüssig bleiben (auch Tablet/Smartphone)?
4. **Arten:** Sind einzelne Arten besonders wichtig, z. B. die Weißtannen und Fichten direkt an der Hütte nach deinen Fotos?

## Entscheidungen (16.12.2026)
1. Es stören die grobe Auflösung **und** zu wenig Abwechslung.
2. Verfeinert werden nur die Bäume um die Hütte (die nahen Bäume der Detailwelt); der übrige Wald bleibt wie er ist.
3. Eine Verdopplung der Ladezeit ist in Ordnung (heute etwa 2 s, künftig höchstens etwa 4 s am Desktop).
4. Keine Art wird bevorzugt.

Damit fallen die Punkte 2 (feinere Instanzstufe) und 4 (mehr Instanzvarianten) weg. Umgesetzt werden Punkt 1 (nahe Bäume mit 12,5 cm) und Punkt 3 (mehr Gestalt), dazu mehr Abwechslung je Baum:
- Wuchs: Schiefstand, einseitige Krone, Zwiesel, abgebrochene oder dürre Spitze, unterschiedliche Astdichte;
- Färbung: hellere und dunklere Nadeln, Altersunterschiede.

## Impact
- `src/world.js` (Baumformen, Varianten, Rasterweite), `src/main.js` (Detailstufen, Kollision, Sichtprüfung), Spezifikation vegetation; README, STATUS.
