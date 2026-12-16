# terrain Specification

## Purpose
Gelände nach echten Geodaten mit mehreren Detailstufen.

## Requirements

### Requirement: Ausrichtung und Geodaten
Die Szene SHALL nach dem OSM-Grundriss gedreht sein (Türseite nach NNO); Gelände aus EU-DEM, Wege, Bäche, Felsen, Wasserfall, Gebäude aus OSM, mit Korrekturen aus Ortskenntnis (der Fahrweg von der Wegkreuzung endet an der Hütte, talwärts geht nur ein schmaler Fußweg weiter); Quellenangabe © OpenStreetMap-Mitwirkende (ODbL), EU-DEM (Copernicus).

#### Scenario: Lage
- **WHEN** die Szene geladen wird
- **THEN** liegen Hütte, Wege und Bäche wie in der Wirklichkeit zueinander

#### Scenario: Fahrweg endet an der Hütte
- **WHEN** man den Erdweg von der Wegkreuzung zur Hütte verfolgt
- **THEN** endet der zweispurige Fahrweg an der Hütte; talwärts am Klo vorbei führt nur ein schmaler Fußweg ohne Reifenspuren

### Requirement: Detailstufen
Das Gelände SHALL in Stufen aufgebaut sein: Detailwelt 25 cm, darum ein Ring mit Voxeln 50 cm breit und 25 cm hoch (Halbstufen) bis ±32 m über die Detailwelt hinaus, Fernbereich 1 m bis ±180 m, Horizont 6 m. Am Übergang Detailwelt–Ring MUST NOT ein Höhensprung der Geländestufen entstehen.

#### Scenario: Übergang zu Fuß
- **WHEN** man zu Fuß von der Detailwelt in den Ring geht
- **THEN** bleiben die Geländestufen 25 cm hoch

### Requirement: Hüttenplatz und Lichtung
Die Hütte SHALL auf einem ebenen Plateau bis an den Erdweg stehen; die Lichtung folgt dem Satellitenbild, sonst dichter Wald.

#### Scenario: Überblick
- **WHEN** die Vogelperspektive gewählt ist
- **THEN** ist die Lichtung wie auf dem Satellitenbild zu sehen
