## MODIFIED Requirements

### Requirement: Ausrichtung und Geodaten
Die Szene SHALL nach dem OSM-Grundriss gedreht sein (Türseite nach NNO); Gelände aus EU-DEM, Wege, Bäche, Felsen, Wasserfall, Gebäude aus OSM, mit Korrekturen aus Ortskenntnis (der Fahrweg von der Wegkreuzung endet an der Hütte, talwärts geht nur ein schmaler Fußweg weiter); Quellenangabe © OpenStreetMap-Mitwirkende (ODbL), EU-DEM (Copernicus).

#### Scenario: Lage
- **WHEN** die Szene geladen wird
- **THEN** liegen Hütte, Wege und Bäche wie in der Wirklichkeit zueinander

#### Scenario: Fahrweg endet an der Hütte
- **WHEN** man den Erdweg von der Wegkreuzung zur Hütte verfolgt
- **THEN** endet der zweispurige Fahrweg an der Hütte; talwärts am Klo vorbei führt nur ein schmaler Fußweg ohne Reifenspuren
