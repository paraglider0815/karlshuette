## Why
Der Mond steht heute immer ungefähr gegenüber der Sonne, ist also stets fast voll. Er soll unterschiedliche Phasen zeigen.

## What Changes
- **Mondalter:** Der Mond hat ein Alter im synodischen Monat (29,53 Tage). Daraus folgen:
  - sein Stand am Himmel: Abstand zur Sonne (Elongation), also Auf- und Untergang etwa 50 min später je Tag;
  - die beleuchtete Fläche: Neumond, zunehmende Sichel, Halbmond, Vollmond, abnehmend.
- **Darstellung:** Die Mondscheibe zeigt die Lichtgrenze (Terminator) passend zur Richtung der Sonne. Der unbeleuchtete Teil ist fast unsichtbar, mit schwachem Erdschein bei schmaler Sichel. Der Halo hängt von der Phase ab.
- **Mondlicht:** Die Helligkeit des Mondlichts auf der Szene folgt der beleuchteten Fläche. Neumondnächte sind entsprechend dunkler, Sterne treten dann stärker hervor.
- **Anzeige:** Im Sonnenbogen bzw. in der Statuszeile steht die Mondphase als Symbol und Name.

## Abgleich mit den bestehenden Anforderungen
| Anforderung | Bezug | Lösung |
|---|---|---|
| sky-daylight · „Echter Sonnenstand“: Sonne und Mond nach echtem Stand | Der Mond lief bisher immer als Vollmond | MODIFIED: Mondstand und Phase nach Mondalter |
| Mondlicht in `main.js` (Schlüssellicht bei Nacht, feste Stärke) | Die Stärke hängt künftig von der Phase ab | Faktor beleuchtete Fläche (Neumond nahe 0, Vollmond wie bisher) |
| walk-mode · Stirnlampe nachts automatisch an | Neumondnächte dunkler | Kein Konflikt; die Stirnlampe hilft gerade dann |
| snowpack · Sonnen- bzw. Mondlicht auf der Schneedecke (`sunDir`/`moonDir`) | Mondrichtung ändert sich | Kein Konflikt, nutzt die neue Richtung |
| Kamera-Regie, Bewohner, Wild | Wild nutzt Sonnenhöhe, nicht den Mond | Kein Konflikt |
| Zeittempo: ein Tag dauert 720 s (normal) | Bei einem Zyklus je 29,5 Szenentagen dauert er im Normaltempo etwa 6 h | Siehe Offene Frage 1 |

## Offene Fragen (beantwortet, siehe Entscheidungen)
1. **Woher kommt die Phase?**
   - (a) Echtes Datum: Die Szene nimmt die tatsächliche Mondphase des heutigen Tages. Winter und Sommer nehmen das reale Datum bzw. den gleichen Tag im Juli.
   - (b) Die Phase rückt mit jedem Szenentag weiter, ein voller Zyklus dauert im Normaltempo etwa 6 h.
   - (c) Wie (b), aber schneller, z. B. ein Zyklus über etwa 8 Szenentage, damit man beim Zuschauen Wechsel sieht. Dann stimmt der Mondstand nicht mehr astronomisch.

   Vorschlag: (a) als Start, danach weiter wie (b).
2. **Bedienung:** Soll es einen Regler oder Knopf für die Mondphase geben, oder reicht der URL-Parameter `?mond=0..29`?

## Entscheidungen (16.12.2026)
1. Die Phase folgt dem echten Datum und der echten Uhrzeit beim Betrachten. Mondalter = Zeit seit einem bekannten Neumond modulo 29,53 Tage. Im Sommer gilt dieselbe Phase.
2. Bedienung nur per URL-Parameter `?mond=0..29.5` (Mondalter in Tagen), kein Regler.

## Impact
- `src/sky.js` (Mondalter, Stand, Shader der Mondscheibe), `src/main.js` (Mondlicht, Anzeige), `index.html` (Anzeige), README, STATUS.
