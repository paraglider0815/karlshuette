## MODIFIED Requirements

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
