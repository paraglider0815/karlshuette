# audio Specification

## Purpose
Synthetische Klangkulisse (Web Audio, keine Dateien).

## Requirements

### Requirement: Klangkulisse
Das System SHALL nach der ersten Nutzeraktion Wind, Rauschen in den Bäumen, Bach, Lagerfeuer und Vögel je nach Jahres- und Tageszeit erzeugen, nach Entfernung und Bildposition gedämpft und im Stereo verteilt; Schalter „Ton an/aus“.

#### Scenario: Ton an
- **WHEN** der Ton eingeschaltet wird
- **THEN** sind Wind und Bach zu hören, das Feuer kommt aus seiner Bildrichtung

### Requirement: Ereignisgeräusche
Tiere, Eiszapfen, Tropfen, Schritte, Dachlawinen und Donner SHALL eigene Geräusche haben.

#### Scenario: Dachlawine
- **WHEN** eine Dachlawine abgeht
- **THEN** rauscht es und der Aufprall klingt dumpf

### Requirement: Laute von Wolf, Rotwild und Maus
Das Audio SHALL synthetisch ein Wolfsheulen, das tiefere Schrecken des Rotwilds und ein Mäusefiepen erzeugen, räumlich an der Position des Tiers.

#### Scenario: Wolf in der Nacht
- **WHEN** ein Wolf nachts erscheint
- **THEN** ist mitunter ein Heulen aus seiner Richtung zu hören

### Requirement: Schritte auf Harsch
Das Audio SHALL beim Gehen auf Harsch ein härteres, knackendes Schrittgeräusch erzeugen als auf Pulverschnee.

#### Scenario: Zu Fuß über Harsch
- **WHEN** man zu Fuß über verharschten Schnee geht
- **THEN** klingen die Schritte hart und knackend
