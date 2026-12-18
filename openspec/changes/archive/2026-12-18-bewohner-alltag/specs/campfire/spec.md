## MODIFIED Requirements

### Requirement: Lebenszyklus
Das Lagerfeuer SHALL klein starten, größer werden, wieder kleiner werden und in Glut übergehen; Phase und Temperatur stehen in der Statuszeile. Herrscht zu Beginn Unwetter (Niederschlag über 0,75), SHALL es an diesem Abend nicht angezündet werden; beginnt Unwetter während des Feuers, SHALL es schneller herunterbrennen.

#### Scenario: Abend
- **WHEN** das Feuer angezündet wird
- **THEN** durchläuft es Anzünden, volle Flamme, Abbrennen und Glut

#### Scenario: Unwetter am Abend
- **WHEN** zur Feuerzeit ein Sturm herrscht
- **THEN** bleibt die Feuerstelle aus und niemand geht hinaus
