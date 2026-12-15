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

### Requirement: Echte Tonaufnahmen für Tierrufe
Das Audio SHALL für Vogel- und Wildrufe wahlweise kurze Ausschnitte echter, frei lizenzierter Aufnahmen abspielen, räumlich wie die synthetischen Rufe (Lautstärke nach Entfernung, Panorama). Fehlt für einen Ruf eine Aufnahme, SHALL der synthetische Ruf erklingen. Ein Umschalter im Panel und der URL-Parameter `ton=echt|synth` SHALL zwischen Aufnahmen und Synthese wechseln.

#### Scenario: Waldkauz mit Aufnahme
- **WHEN** Aufnahmen eingeschaltet sind und nachts der Waldkauz ruft
- **THEN** erklingt ein Ausschnitt einer echten Waldkauz-Aufnahme

#### Scenario: Umschalten
- **WHEN** der Umschalter auf Synthese steht
- **THEN** klingen alle Rufe wie bisher synthetisch

### Requirement: Bach und Schritte als Aufnahme
Der Bach SHALL als nahtlose Schleife einer echten Aufnahme erklingen (Ende und Anfang überblendet), gesteuert wie bisher durch Pegel, Eis, Entfernung und Blickrichtung. Schritte im Schnee SHALL einzelne Schritte aus einer Aufnahme spielen, nicht die ganze Aufnahme. Beim Umschalten SHALL der Bach weich zwischen Aufnahme und Synthese überblenden.

#### Scenario: Schleife ohne Knacken
- **WHEN** die Bach-Aufnahme von vorn beginnt
- **THEN** ist keine Naht und kein Knacken zu hören

#### Scenario: Ein Schritt
- **WHEN** man zu Fuß durch Pulverschnee geht
- **THEN** erklingt je Schritt genau ein aufgenommener Schritt

### Requirement: Quellenangaben der Aufnahmen
Für jede verwendete Aufnahme SHALL Urheber, Lizenz und Quelle in `sounds/CREDITS.md` und im README stehen, und die Seite SHALL darauf verlinken.

#### Scenario: Lizenz nachvollziehbar
- **WHEN** jemand wissen will, woher ein Ruf stammt
- **THEN** findet er Urheber, Lizenz und Link in den Quellenangaben

### Requirement: Tierlaute nach Entfernung
Jeder Tierlaut (Vögel und Wild) SHALL am Ort des Tiers erklingen:
- leiser mit der Entfernung zur Kamera (etwa 1/Abstand);
- dumpfer mit der Entfernung (Tiefpass);
- mit Panorama nach Blickrichtung.

Jenseits einer artabhängigen Hörweite SHALL der Laut nicht erklingen. Vogelrufe ohne Ort SHALL es nicht geben.

#### Scenario: Kamera weit draußen
- **WHEN** die Kamera weit über dem Wald steht und kein Vogel in Hörweite ist
- **THEN** ist kein Vogelruf zu hören

#### Scenario: Unter einem singenden Vogel
- **WHEN** man zu Fuß unter dem Baum eines singenden Buchfinken steht
- **THEN** ist sein Gesang deutlich und aus seiner Richtung zu hören

#### Scenario: Wolf in der Ferne
- **WHEN** ein Wolf 300 m entfernt heult
- **THEN** ist er leise und dumpf zu hören, eine Maus in 30 m dagegen nicht
