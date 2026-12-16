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
Nach 10 s ohne Eingabe SHALL eine Kamerafahrt starten. Ist gerade eine Person (Bewohner) oder ein Tier auf der Lichtung zu sehen, SHALL sie dorthin fahren, das Motiv langsam umkreisen und ihm folgen. Sonst SHALL sie die Highlights anfahren: Türseite, Schopf, Holzpolter, Wegkreuzung, Dach, Böschung, Feuerstelle, Klo, Innenansichten, Überblick. Die Kamera SHALL dabei langsam schwenken (höchstens etwa 7 °/s) und langsam zwischen den Orten fahren (höchstens etwa 1,2 m/s), und der Blickwinkel SHALL frei von Hütte und Bäumen sein.

#### Scenario: Leerlauf
- **WHEN** 10 s keine Eingabe erfolgt
- **THEN** startet die Kamerafahrt

#### Scenario: Bewohner unterwegs
- **WHEN** ein Bewohner draußen ist
- **THEN** fährt die Kamera zu ihm und folgt ihm eine Weile

#### Scenario: Keine schnellen Schwenks
- **WHEN** die Kamerafahrt von einem Motiv zum nächsten wechselt
- **THEN** dreht sie sich langsam und gleichmäßig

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
Die Steuerbox SHALL ohne Maus darüber nur den Sonnenbogen zeigen und beim Darüberfahren aufklappen. Auf Touch-Geräten SHALL ein Tippen auf den Sonnenbogen sie auf- und zuklappen.

#### Scenario: Maus außerhalb
- **WHEN** die Maus nicht über der Steuerbox ist
- **THEN** ist nur der Sonnenbogen zu sehen

### Requirement: Sonnenbogen statt Uhr
Die eingeklappte Steuerbox SHALL statt Digitaluhr und Monat einen Sonnenbogen zeigen. Dazu gehören:
- der Verlauf der Sonnenhöhe über den Tag, mit Horizont;
- ein Sonnenpunkt zur aktuellen Uhrzeit;
- die Zeiten von Sonnenauf- und -untergang.

Die genaue Uhrzeit SHALL beim Aufklappen zu sehen sein. Einen Monat SHALL die Box nicht anzeigen.

#### Scenario: Winterabend
- **WHEN** im Winter die Sonne untergegangen ist
- **THEN** steht der Sonnenpunkt blass unter dem Horizont, und die Untergangszeit ist unter dem Bogen abzulesen
