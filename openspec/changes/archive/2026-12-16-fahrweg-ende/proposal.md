## Why
Der zweispurige Fahrweg (Erdweg mit Reifenspuren), der von oben (Wegkreuzung) kommt, endet in Wirklichkeit an der Hütte. In der Szene läuft er aber als Fahrweg mit Reifenspuren weiter talwärts am Klo vorbei. Grund ist, dass OSM ihn als einen durchgehenden Weg (`track`, grade5, 2,6 m) führt.

## What Changes
- Der Fahrweg von der Wegkreuzung endet an der Hütte, auf Höhe des Hüttenplatzes.
- Talwärts ab der Hütte (am Klo vorbei) geht es als schmaler Fußweg weiter: etwa 1 m breit, ohne Reifenspuren und Pfützen, mit Gras bzw. Schnee bis an den Rand, dazu Trittspuren.
- Die Aufteilung geschieht beim Laden der Geodaten: Der OSM-Weg wird an der Hütte in zwei Teile getrennt (`world.js`). Gelände, 50-cm-Ring, Fernbereich, Pfützen, Wild und Bewohner nutzen automatisch die neue Einteilung.

## Abgleich mit den bestehenden Anforderungen
| Anforderung | Bezug | Lösung |
|---|---|---|
| terrain · „Ausrichtung und Geodaten“: Wege aus OSM | Der Weg weicht hier bewusst von OSM ab (Ortskenntnis) | MODIFIED: Wege aus OSM mit Korrektur, Fahrweg endet an der Hütte |
| terrain · „Hüttenplatz und Lichtung“: Plateau bis an den Erdweg | Der Erdweg reicht weiter bis an die Hütte | Kein Konflikt |
| hydro-ice · Pfützen „auf dem Erdweg (vor allem in den Fahrspuren)“ | Westlich der Hütte keine Fahrspuren mehr | Pfützen nur noch auf dem Fahrweg, kein Konflikt |
| Wanderungen (Change `bewohner-alltag`): „talwärts am Klo vorbei“ | Führt jetzt über den Fußweg | Kein Konflikt, passt |
| Wild (`openness` und Wegnähe für Waldrand-Punkte) | Schmalerer Weg westlich der Hütte | Kein Konflikt: Wegnähe wird mit der neuen Breite gerechnet |
| Kamerafahrt: Stationen Türseite und Feuerstelle | Blick auf den Weg westlich der Hütte | Kein Konflikt, nur andere Optik |

## Offene Fragen (beantwortet, siehe Entscheidungen)
1. **Wo genau endet der Fahrweg?** Vorschlag: am Hüttenplatz vor der Türseite, etwa auf Höhe der Hüttenmitte, mit einer kleinen Wendefläche. Oder schon am Holzschopf?
2. **Fußweg talwärts:** Folgt er dem bisherigen OSM-Verlauf bis zum Ende des Ausschnitts, oder endet bzw. verzweigt er irgendwo (z. B. nach dem Klo)?
3. **Breite und Belag des Fußwegs:** Vorschlag: etwa 1 m, Erde mit Wurzeln, im Winter nur Trittspuren.

## Entscheidungen (16.12.2026)
1. Der Fahrweg endet auf dem Hüttenplatz vor der Türseite, ohne Wendefläche.
2. Der Fußweg talwärts folgt dem bisherigen OSM-Verlauf bis zum Rand des Ausschnitts. Das ist eine Annahme, weil die Frage nicht beantwortet wurde.
3. Er ist etwa 1 m breit, aus Erde mit Wurzeln, im Winter nur mit Trittspuren. Auch das ist eine Annahme, weil die Frage nicht beantwortet wurde.

## Impact
- `src/world.js` (Aufteilung des Weges, Breite und Spuren je Abschnitt), ggf. `tools/make_geodata.py`; README, STATUS.
