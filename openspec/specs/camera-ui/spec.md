# camera-ui Specification

## Purpose
Orbit-Kamera mit Anflug und Kamerafahrt, das Bedienfeld unten links und URL-Parameter für Tests.

## Requirements

### Requirement: Orbit-Kamera und Anflug
Die Kamera SHALL per Ziehen drehen, Rechtsklick/Shift verschieben, Scrollen/Pinch zoomen; beim Laden fliegt sie von oben heran und geht in die Kamerafahrt über.

#### Scenario: Laden
- **WHEN** die Seite geladen wird
- **THEN** startet ein Anflug, Mausbewegung bricht ihn ab

### Requirement: Kamerafahrt
Eine Kamerafahrt SHALL über die Highlights (Türseite, Schopf, Holzpolter, Wegkreuzung, Dach, Böschung, Feuerstelle, Klo, Innenansichten, Überblick) führen und nach 10 s ohne Eingabe starten.

#### Scenario: Leerlauf
- **WHEN** 10 s keine Eingabe erfolgt
- **THEN** startet die Kamerafahrt

### Requirement: Bedienfeld
Ein Panel SHALL Uhrzeit, Zeitregler, Pause, Tempo, Wetter, Winter/Sommer, Kamerafahrt, Innenraum, Zu Fuß und Ton bieten (deutsch).

#### Scenario: Jahreszeit
- **WHEN** „Sommer“ gewählt wird
- **THEN** wird die Welt im Sommerzustand neu aufgebaut

### Requirement: URL-Parameter
Das System SHALL Test-Parameter unterstützen: `t`, `season`, `pause`, `notour`, `nointro`, `mute`, `view`, `target`, `inside`, `hideui`, `weather`, `wild`, `walk`.

#### Scenario: Test-URL
- **WHEN** `?t=22&weather=sturm` aufgerufen wird
- **THEN** startet die Szene um 22 Uhr im Sturm

### Requirement: Eingeklappte Steuerbox
Die Steuerbox SHALL ohne Maus darüber nur Uhrzeit und Monat zeigen und beim Darüberfahren aufklappen; auf Touch-Geräten SHALL ein Tippen auf die Uhrzeit sie auf- und zuklappen.

#### Scenario: Maus außerhalb
- **WHEN** die Maus nicht über der Steuerbox ist
- **THEN** sind nur Uhrzeit und Monat zu sehen
