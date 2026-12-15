## ADDED Requirements

### Requirement: Sonnenbogen statt Uhr
Die eingeklappte Steuerbox SHALL statt Digitaluhr und Monat einen Sonnenbogen zeigen. Dazu gehören:
- der Verlauf der Sonnenhöhe über den Tag, mit Horizont;
- ein Sonnenpunkt zur aktuellen Uhrzeit;
- die Zeiten von Sonnenauf- und -untergang.

Die genaue Uhrzeit SHALL beim Aufklappen zu sehen sein. Einen Monat SHALL die Box nicht anzeigen.

#### Scenario: Winterabend
- **WHEN** im Winter die Sonne untergegangen ist
- **THEN** steht der Sonnenpunkt blass unter dem Horizont, und die Untergangszeit ist unter dem Bogen abzulesen

## MODIFIED Requirements

### Requirement: Eingeklappte Steuerbox
Die Steuerbox SHALL ohne Maus darüber nur den Sonnenbogen zeigen und beim Darüberfahren aufklappen. Auf Touch-Geräten SHALL ein Tippen auf den Sonnenbogen sie auf- und zuklappen.

#### Scenario: Maus außerhalb
- **WHEN** die Maus nicht über der Steuerbox ist
- **THEN** ist nur der Sonnenbogen zu sehen
