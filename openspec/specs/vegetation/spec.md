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

#### Scenario: Gestalt aus der Nähe
- **WHEN** man einen Baum bei der Hütte aus wenigen Metern ansieht
- **THEN** ist er fein aufgelöst (12,5 cm) und zeigt arttypische Einzelheiten (Rinde, Astform, Zapfen bzw. Feinzweige, Wurzelanläufe)

#### Scenario: Abwechslung
- **WHEN** man die Bäume um die Hütte vergleicht
- **THEN** unterscheiden sie sich in Wuchs (Schiefstand, Kronenform, Zwiesel, Spitze) und Färbung

### Requirement: Adlerfarn nach Jahreszeit
Die Vegetation SHALL Adlerfarn in Beständen an Waldrändern, an der Böschung und am Rand der Lichtungen zeigen. Im Sommer SHALL er grün und etwa 75–100 cm hoch sein, im Winter hellbraun, dürr und niedriger, aber teilweise über den Schnee ragen.

#### Scenario: Sommer
- **WHEN** die Szene im Sommer gezeigt wird
- **THEN** stehen am Lichtungsrand grüne Farnbestände

#### Scenario: Winter
- **WHEN** die Szene im Winter mit dünner Schneedecke gezeigt wird
- **THEN** ragen hellbraune, dürre Farnwedel aus dem Schnee

### Requirement: Feines Unterholz
Das Unterholz SHALL im 12,5-cm-Raster dargestellt werden, mit mehreren Varianten je Art, die per Instancing verteilt werden. Junge Bäume und Totholz MAY im 25-cm-Raster bleiben. Die Bildrate SHALL auf einem Desktop-Rechner bei 60 fps bleiben.

#### Scenario: Farn aus der Nähe
- **WHEN** man nah an einen Adlerfarn heranzoomt
- **THEN** sind Stiel, Wedel und Fiedern einzeln erkennbar
