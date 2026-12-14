## ADDED Requirements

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
