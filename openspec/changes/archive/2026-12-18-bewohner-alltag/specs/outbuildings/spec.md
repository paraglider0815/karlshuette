## MODIFIED Requirements

### Requirement: Holzschopf
Der Holzschopf SHALL an der OSM-Position stehen, mit Doppeltür zum Weg, Bretterboden, Brennholz, Hackklotz, Regal, Werkzeug und Pultdach. Ein Türflügel SHALL tagsüber offen und nachts geschlossen sein; die Bewohner schließen ihn abends und öffnen ihn morgens. Der Brennholzstapel SHALL kleiner werden, wenn Holz geholt wird.

#### Scenario: Schopf ansehen
- **WHEN** die Kamera in den Schopf blickt
- **THEN** sind Brennholz und Einrichtung sichtbar

#### Scenario: Nacht
- **WHEN** es Nacht ist
- **THEN** sind beide Türflügel des Schopfs geschlossen

#### Scenario: Holz geholt
- **WHEN** ein Bewohner Holz aus dem Schopf holt
- **THEN** ist der Stapel danach sichtbar kleiner
