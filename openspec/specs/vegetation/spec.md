# vegetation Specification

## Purpose
Wald und Bodenvegetation nach den Fotos, mit Detailgrad nach Kameraabstand.

## Requirements

### Requirement: Mischwald nach Fotos
Der Wald SHALL aus Fichte, Weißtanne, Buche und Birke bestehen, mit Moos am Stammfuß, toten unteren Ästen mit Flechten, Jungwuchs, Heidelbeere, Farnen, Brombeere, Weidenröschen, Totholz und bemoosten Felsen.

#### Scenario: Waldrand
- **WHEN** der Lichtungsrand betrachtet wird
- **THEN** sind verschiedene Baumarten und Unterholz zu sehen

### Requirement: Kronenansatz
Die meisten Fichten und Tannen SHALL unten keine Zweige haben (Kronenansatz bei ca. 35–60 % der Höhe); Zweige bis zum Boden sind die Ausnahme (junge Bäume, ca. 12 % der Altbäume).

#### Scenario: Stämme
- **WHEN** man durch den Wald geht
- **THEN** sieht man überwiegend freie Stämme unter den Kronen

### Requirement: Bewuchs unter Einzelbäumen
Unter Kronen SHALL je nach Schneefall weniger Schnee liegen (Baumtrichter); bei wenig Schnee bleiben Gras und Moos sichtbar.

#### Scenario: Wenig Schnee
- **WHEN** wenig Schnee gefallen ist
- **THEN** sind unter Einzelbäumen Moos und Gras sichtbar

### Requirement: Baum-Detailgrad nach Kamera
Instanz-Bäume SHALL je nach Kameraabstand (mit Bildwinkel-Korrektur und Hysterese) zwischen 50 cm, 1 m und 2 m Voxelgröße wechseln; nur die nahe Stufe wirft Schatten.

#### Scenario: Heranzoomen
- **WHEN** die Kamera sich Bäumen nähert
- **THEN** werden diese feiner dargestellt

### Requirement: Adlerfarn nach Jahreszeit
Die Vegetation SHALL Adlerfarn in Beständen an Waldrändern, an der Böschung und am Rand der Lichtungen zeigen. Im Sommer SHALL er grün und etwa 75–100 cm hoch sein, im Winter hellbraun, dürr und niedriger, aber teilweise über den Schnee ragen.

#### Scenario: Sommer
- **WHEN** die Szene im Sommer gezeigt wird
- **THEN** stehen am Lichtungsrand grüne Farnbestände

#### Scenario: Winter
- **WHEN** die Szene im Winter mit dünner Schneedecke gezeigt wird
- **THEN** ragen hellbraune, dürre Farnwedel aus dem Schnee
