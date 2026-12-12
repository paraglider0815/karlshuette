# campfire Specification

## Purpose
Lagerfeuer vor dem Tisch-Giebel mit Lebenszyklus vom Anzünden bis zur Glut, passendem Rauch und Licht.

## Requirements

### Requirement: Lebenszyklus
Das Lagerfeuer SHALL klein starten, größer werden, wieder kleiner werden und in Glut übergehen; Phase und Temperatur stehen in der Statuszeile.

#### Scenario: Abend
- **WHEN** das Feuer angezündet wird
- **THEN** durchläuft es Anzünden, volle Flamme, Abbrennen und Glut

### Requirement: Rauch passend zum Feuer
Rauchmenge und -farbe SHALL zur Feuerphase passen (beim Anzünden dicht und hell, bei Glut dünn).

#### Scenario: Glut
- **WHEN** das Feuer in Glut übergegangen ist
- **THEN** steigt nur noch dünner Rauch auf
