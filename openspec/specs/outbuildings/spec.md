# outbuildings Specification

## Purpose
Holzschopf und Klohäuschen an den echten Positionen, mit Innenraum.

## Requirements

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

### Requirement: Klohäuschen
Das Klohäuschen SHALL an der OSM-Position stehen, Tür zur Böschung, mit Sitzbank, Klopapier, Fenster, Laterne und bemoostem Pultdach.

#### Scenario: Klo ansehen
- **WHEN** die Kamera ins Klo blickt
- **THEN** sind Sitzbank und Einrichtung sichtbar

### Requirement: Kerze im Klohäuschen
Das Licht im Klohäuschen SHALL eine Kerze in der Laterne sein: schwacher, warmer, flackernder Schein mit kleiner Reichweite. Die Kerze SHALL nur brennen, während im Dunkeln jemand auf dem Klo ist.

#### Scenario: Abends niemand auf dem Klo
- **WHEN** es dunkel ist und niemand auf dem Klo ist
- **THEN** sind Laterne und Fenster des Klohäuschens dunkel

#### Scenario: Klogang im Dunkeln
- **WHEN** im Dunkeln jemand zum Klo geht
- **THEN** leuchtet die Kerze, solange er drin ist, und geht danach aus
