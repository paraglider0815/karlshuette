## ADDED Requirements

### Requirement: Kerze im Klohäuschen
Das Licht im Klohäuschen SHALL eine Kerze in der Laterne sein: schwacher, warmer, flackernder Schein mit kleiner Reichweite. Die Kerze SHALL nur brennen, während im Dunkeln jemand auf dem Klo ist.

#### Scenario: Abends niemand auf dem Klo
- **WHEN** es dunkel ist und niemand auf dem Klo ist
- **THEN** sind Laterne und Fenster des Klohäuschens dunkel

#### Scenario: Klogang im Dunkeln
- **WHEN** im Dunkeln jemand zum Klo geht
- **THEN** leuchtet die Kerze, solange er drin ist, und geht danach aus
