## MODIFIED Requirements

### Requirement: Hüttenbewohner als durchsichtige Figuren
Die Szene SHALL zwei Hüttenbewohner simulieren. Sie SHALL als durchsichtige, schwach leuchtende Figuren ohne Schattenwurf erscheinen, Kleidung und Haut leicht farbig angedeutet, und nur im Beobachtermodus sichtbar sein. Im Zu-Fuß-Modus SHALL ihr Tun unsichtbar weiterlaufen. In der Hütte SHALL ein Bewohner nur in der Innenansicht zu sehen sein.

#### Scenario: Beobachten
- **WHEN** man nicht zu Fuß unterwegs ist und ein Bewohner draußen ist
- **THEN** ist er als durchsichtige Figur zu sehen

#### Scenario: Zu Fuß
- **WHEN** der Zu-Fuß-Modus aktiv ist
- **THEN** sind keine Bewohnerfiguren zu sehen, Fußspuren und Kerze entstehen trotzdem

#### Scenario: Drinnen
- **WHEN** ein Bewohner in der Hütte ist und die Innenansicht geschlossen ist, oder er im Klo oder fern auf Wanderung ist
- **THEN** ist er nicht zu sehen; er blendet an der Tür bzw. im Wald weich aus und ein

#### Scenario: Innenansicht
- **WHEN** die Innenansicht offen ist und ein Bewohner in der Hütte ist
- **THEN** ist er an seinem Platz zu sehen (Bett, Matratze, Herd, Tisch, Treppe)

### Requirement: Tätigkeiten der Bewohner
Die Bewohner SHALL schlafen, kochen, am Tisch lesen, Holz aus dem Schopf holen, Holz hacken, das Lagerfeuer anzünden, daran stehen oder sitzen und grillen, aufs Klo gehen, wandern, Wasser holen (im Winter Schnee im Topf) und bei Sonne auf der Bank sitzen. Die Tätigkeiten SHALL zu Tageszeit, Jahreszeit und Wetter passen.

#### Scenario: Lagerfeuer
- **WHEN** das Lagerfeuer brennt
- **THEN** hat ein Bewohner zuvor Holz aus dem Schopf gebracht und kniend angezündet; meistens sind beide Bewohner am Feuer, stehen oder sitzen, und gehen hinein, wenn es herunterbrennt

#### Scenario: Holz holen
- **WHEN** im Winter geheizt wird
- **THEN** geht ab und zu ein Bewohner zum Schopf und trägt einen Arm voll Holz in die Hütte; der Stapel im Schopf wird kleiner

#### Scenario: Klo
- **WHEN** ein Bewohner im Dunkeln auf dem Klo ist
- **THEN** brennt die Kerze; zuvor ist er sichtbar zum Klo gegangen, nachts vom Schlafplatz aus

#### Scenario: Wandern
- **WHEN** es tagsüber trocken ist
- **THEN** brechen häufig beide Bewohner gemeinsam zu einer Wanderung auf: talwärts am Klo vorbei oder bergwärts am Holzschopf vorbei und an der Wegkreuzung geradeaus, links oder rechts; sie verschwinden erst deutlich im Wald und kommen vor der Dämmerung zurück

#### Scenario: Fußspuren
- **WHEN** im Winter Schnee liegt
- **THEN** hinterlassen die Bewohner Fußspuren entlang ihrer tatsächlichen Wege; anonyme Spaziergänge gibt es nicht

#### Scenario: Grillen
- **WHEN** Bewohner am brennenden Lagerfeuer sind
- **THEN** halten einige einen Stock mit Wurst ins Feuer

#### Scenario: Schnee schmelzen
- **WHEN** im Winter Wasser gebraucht wird
- **THEN** füllt ein Bewohner einen Topf mit Schnee vom Schneehaufen neben dem Eingang und trägt ihn hinein; der Haufen wird kleiner

#### Scenario: Sonnenbank
- **WHEN** die Sonne scheint, es trocken ist und nicht zu kalt
- **THEN** setzen sich ab und zu ein oder zwei Bewohner auf die Bank, die der Sonne zugewandt ist

#### Scenario: Holz hacken
- **WHEN** es tagsüber nicht regnet
- **THEN** hackt ab und zu ein Bewohner am Hackklotz Holz (hörbares Schlagen) und trägt es in die Hütte

## ADDED Requirements

### Requirement: Schlafen
Nachts SHALL ein Bewohner im Bett im Erdgeschoss und der andere auf einer Matratze im Dachboden schlafen. Schlafenszeit und Aufstehen SHALL von Tag zu Tag schwanken. Der Weg in den Dachboden SHALL über die Treppe und die Deckenluke führen.

#### Scenario: Nacht
- **WHEN** es nach der Schlafenszeit ist und die Innenansicht offen ist
- **THEN** liegt ein Bewohner im Bett unten und einer auf der Matratze oben

#### Scenario: Zu Bett gehen
- **WHEN** der obere Schläfer zu Bett geht
- **THEN** steigt er die Treppe hinauf, oben geht kurz Licht an und wieder aus

### Requirement: Kochen und Lesen
Morgens und abends SHALL ein Bewohner am Holzherd kochen; dabei SHALL die Herdglut und der Kaminrauch stärker sein. Abends SHALL ab und zu ein Bewohner auf der Eckbank am Tisch lesen; dabei brennt im Erdgeschoss Licht.

#### Scenario: Abendessen
- **WHEN** es abends ist und ein Bewohner kocht
- **THEN** steht er am Herd und rührt, der Herd glüht, aus dem Kamin steigt mehr Rauch

#### Scenario: Lesen
- **WHEN** abends ein Bewohner liest
- **THEN** sitzt er mit einem Buch am Tisch und unten brennt Licht

### Requirement: Strecken am Morgen
Morgens SHALL sich ein Bewohner beim ersten Verlassen der Hütte manchmal strecken.

#### Scenario: Erster Gang am Morgen
- **WHEN** ein Bewohner morgens zum ersten Mal hinausgeht
- **THEN** bleibt er manchmal kurz stehen und streckt die Arme hoch

### Requirement: Flachere Wege
Liegt nahe am geplanten Weg ein weniger steiler, SHALL ein Bewohner diesen nehmen, sofern er höchstens etwa 30 % länger ist. Gebäude und Möbel SHALL dabei umgangen werden.

#### Scenario: Steiler Hang
- **WHEN** der direkte Weg über eine steile Stelle führt und daneben flacheres Gelände liegt
- **THEN** geht der Bewohner über das flachere Gelände

### Requirement: Schnee räumen
Liegt auf den Wegen zwischen Hütte, Klo und Holzschopf mehr als 1 m Schnee, SHALL tagsüber ein Bewohner sie mit der Schaufel freiräumen; der Schnee SHALL seitlich als Wall liegen bleiben. Den Platz vor der Tür SHALL er so freischaufeln, dass neben dem Eingang ein Schneehaufen entsteht, von dem Schnee zum Schmelzen geholt wird.

#### Scenario: Tiefer Schnee
- **WHEN** nach starkem Schneefall mehr als 1 m Schnee auf den Wegen liegt
- **THEN** schaufelt ein Bewohner einen schmalen Weg frei und daneben entsteht ein Schneewall

### Requirement: Unwetter
Bei sehr starkem Schnee oder Regen (Niederschlag über 0,75) SHALL kein Bewohner hinausgehen, außer aufs Klo oder zum Holzholen. Wer draußen ist, SHALL seine Tätigkeit abbrechen und hineingehen; Wanderer SHALL umkehren.

#### Scenario: Sturm
- **WHEN** ein Schneesturm herrscht
- **THEN** sind die Bewohner im Haus; nur für Klo und Holz geht ab und zu einer kurz hinaus

#### Scenario: Unwetter zieht auf
- **WHEN** ein Bewohner draußen auf der Bank sitzt und Unwetter beginnt
- **THEN** steht er auf und geht hinein

#### Scenario: Schneehaufen am Eingang
- **WHEN** der Platz vor der Tür freigeschaufelt wird
- **THEN** liegt der Schnee danach als Haufen neben dem Eingang
