## Kontext
Die Bewohner laufen in echter Zeit (1,25 m/s), ihr Tagesplan rechnet in Szenenstunden (1 h = 15 s). Drinnen sind sie bisher ein Zustand ohne Figur (`where: 'hut'`).

## Entscheidungen
- **Innenraum als Ort mit Figur:** `where: 'hut'` bekommt Plätze (Bett, Matratze, Herd, Eckbank, Treppe) und innere Wege: Tür → Raum → Treppe → Luke → Dachboden. Die Figur ist sichtbar, wenn die Innenansicht offen ist (`state.cut > 0.5`) und nicht zu Fuß gegangen wird. Von außen bleibt sie unsichtbar.
- **Neue Posen:** Liegen (Bett, Matratze), Sitzen mit Buch (Arme vor, Kopf gesenkt, Buch als Gegenstand), Rühren am Herd (Topf), Strecken (Arme hoch, leicht zurückgelehnt), Schaufeln (wie Hacken, aber seitlich werfen).
- **Wegplanung:** Ein Raster von 0,5 m in einem Korridor von etwa ±8 m (Nutzerwunsch, zuvor ±4 m) um die bisherige Linie. Kosten sind Länge mal (1 + k · Steigung²); Hindernisse (Hütte, Tisch, Steine) sind gesperrt. A*-Suche beim Planen, Ergebnis pro Ziel zwischengespeichert. Ist der gefundene Weg höchstens 30 % länger, wird er genommen.
- **Schneehaufen am Eingang:** feste Stelle seitlich der Tür, etwa 1,5 m neben dem Trittstein, nicht auf dem Weg. Beim Freischaufeln vor der Tür wird der Schnee dorthin geworfen (massenerhaltend in der Schneedecke). Schneeholen nimmt dort ab (`stamp` bzw. Abtrag). Ist der Haufen kleiner als etwa 30 cm, wird zuerst geschaufelt.
- **Hohlweg:** Je Schneefeld zählt ein Trittzähler mit. Jeder weitere Tritt setzt die Schneehöhe stärker herab (Untergrenze etwa 5 cm über Grund), Neuschnee füllt langsam auf. Die Spurbreite wächst etwas mit der Häufigkeit.
- **Räumen:** Ab 1 m mittlerer Schneehöhe auf den Wegen geht ein Bewohner tagsüber mit Schaufel die Wege ab (Hütte–Klo, Hütte–Schopf). Je Schritt wird ein 0,75 m breiter Streifen auf etwa 10 cm abgetragen. Der Schnee wird massenerhaltend seitlich aufgehäuft. Ton: Schaufelgeräusch.
- **Schopftür:** Gleiches Verfahren wie bei Hütten- und Klotür (Teil aus dem Gitter gelöst, drehbar). Im Kollisionsgitter wird der Flügel je nach Zustand gesetzt oder geleert.
- **Holzstapel:** Die Brennholz-Voxel des Schopfs werden in einer festen Reihenfolge (von oben vorne nach hinten) abgetragen. Der Schopf wird neu gemeshed, höchstens einmal je Holzholen. Nachschub je nach Frage 3.
- **Licht folgt Bewohnern:** `lightPlan` wird ersetzt durch Zustände der Bewohner (wach und drinnen unten oder oben, liest, kocht, geht zu Bett, steht auf).

## Risiken
- Der Innenraum ist eng (Möbel, Treppe 45°). Innere Wege werden von Hand gelegt und im Browser geprüft.
- Neu-Meshen des Schopfs und Räumen kosten Zeit. Beides passiert selten und nur außerhalb der Bildschleife-Spitzen.
