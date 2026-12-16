# residents Specification

## Purpose

TBD - created by archiving change huettenbewohner. Update Purpose after archive.

## Requirements

### Requirement: Hüttenbewohner als durchsichtige Figuren
Die Szene SHALL zwei Hüttenbewohner simulieren. Sie SHALL als durchsichtige, schwach leuchtende Figuren ohne Schattenwurf erscheinen, Kleidung und Haut leicht farbig angedeutet, und nur im Beobachtermodus sichtbar sein. Im Zu-Fuß-Modus SHALL ihr Tun unsichtbar weiterlaufen.

#### Scenario: Beobachten
- **WHEN** man nicht zu Fuß unterwegs ist und ein Bewohner draußen ist
- **THEN** ist er als durchsichtige Figur zu sehen

#### Scenario: Zu Fuß
- **WHEN** der Zu-Fuß-Modus aktiv ist
- **THEN** sind keine Bewohnerfiguren zu sehen, Fußspuren und Kerze entstehen trotzdem

#### Scenario: Drinnen
- **WHEN** ein Bewohner in Hütte, Klo oder fern auf Wanderung ist
- **THEN** ist er nicht zu sehen; er blendet an der Tür bzw. im Wald weich aus und ein

### Requirement: Tätigkeiten der Bewohner
Die Bewohner SHALL Holz aus dem Schopf holen, Holz hacken, das Lagerfeuer anzünden und daran stehen und grillen, aufs Klo gehen, wandern, Wasser holen (im Winter Schnee im Topf) und bei Sonne auf der Bank sitzen. Die Tätigkeiten SHALL zu Tageszeit, Jahreszeit und Wetter passen.

#### Scenario: Lagerfeuer
- **WHEN** das Lagerfeuer beginnt
- **THEN** hat ein Bewohner Holz aus dem Schopf zur Feuerstelle getragen und kniet zum Anzünden; während es brennt, stehen ein bis drei Bewohner daran und gehen hinein, wenn es herunterbrennt

#### Scenario: Holz holen
- **WHEN** im Winter geheizt wird
- **THEN** geht ab und zu ein Bewohner zum Schopf und trägt einen Arm voll Holz in die Hütte

#### Scenario: Klo
- **WHEN** ein Bewohner im Dunkeln auf dem Klo ist
- **THEN** brennt die Kerze; zuvor ist er sichtbar zum Klo gegangen

#### Scenario: Wandern
- **WHEN** es tagsüber trocken ist
- **THEN** brechen ab und zu ein oder zwei Bewohner auf dem Erdweg auf, verschwinden im Wald und kommen vor der Dämmerung zurück

#### Scenario: Fußspuren
- **WHEN** im Winter Schnee liegt
- **THEN** hinterlassen die Bewohner Fußspuren entlang ihrer Wege; anonyme Spaziergänge gibt es nicht mehr

#### Scenario: Grillen
- **WHEN** Bewohner am brennenden Lagerfeuer stehen
- **THEN** halten einige einen Stock mit Wurst ins Feuer

#### Scenario: Schnee schmelzen
- **WHEN** im Winter Wasser gebraucht wird
- **THEN** füllt ein Bewohner kniend einen Topf mit Schnee neben der Hütte und trägt ihn hinein; an der Stelle fehlt danach Schnee

#### Scenario: Sonnenbank
- **WHEN** die Sonne scheint, es trocken ist und nicht zu kalt
- **THEN** setzen sich ab und zu ein oder zwei Bewohner auf die Bank, die der Sonne zugewandt ist

#### Scenario: Holz hacken
- **WHEN** es tagsüber nicht regnet
- **THEN** hackt ab und zu ein Bewohner am Hackklotz im Schopf Holz (hörbares Schlagen) und trägt es in die Hütte

### Requirement: Wild meidet die Bewohner
Wild SHALL vor Bewohnern früher fliehen als vor der Kamera (Reh ab etwa 25 m, Rothirsch 32 m, Fuchs 18 m, Wolf 45 m, Hase 14 m). Solange ein Bewohner draußen ist, SHALL kein Großwild auf die Lichtung kommen.

#### Scenario: Bewohner tritt aus der Tür
- **WHEN** ein Reh auf der Lichtung steht und ein Bewohner auf etwa 20 m herauskommt
- **THEN** flieht das Reh in den Wald

### Requirement: Zeittempo
Ein Szenentag SHALL bei „langsam“ 1920 s, bei „normal“ 720 s und bei „schnell“ 200 s dauern.

#### Scenario: Standardtempo
- **WHEN** die Szene startet
- **THEN** vergeht eine Szenenstunde in 30 s

### Requirement: Bewohner öffnen Türen
Bewohner SHALL die Hüttentür und die Klotür öffnen, wenn sie hinaus- oder hineingehen, und die Tür SHALL danach wieder zufallen. Im Zu-Fuß-Modus SHALL keine Tür von selbst aufgehen.

#### Scenario: Hinausgehen
- **WHEN** ein Bewohner die Hütte verlässt
- **THEN** geht die Hüttentür nach innen auf, er tritt heraus, und sie fällt hörbar zu

#### Scenario: Klo
- **WHEN** ein Bewohner das Klo betritt oder verlässt
- **THEN** geht die Klotür nach außen auf und wieder zu

### Requirement: Geräusche der Bewohner
Die Bewohner SHALL beim Beobachten hörbar sein, räumlich und nach Entfernung wie Tierlaute. Zu hören SHALL sein: Schritte (Schnee als Aufnahme, Harsch, Boden), Holzscheite beim Aufnehmen und Ablegen, Hacken, Schneeschaufeln, Brutzeln beim Grillen, Wasserschöpfen und Türen.

#### Scenario: Schritte im Schnee
- **WHEN** ein Bewohner im Winter in Kameranähe geht
- **THEN** sind seine Schritte im Schnee zu hören

#### Scenario: Zu Fuß
- **WHEN** der Zu-Fuß-Modus aktiv ist
- **THEN** sind keine Bewohnergeräusche zu hören
