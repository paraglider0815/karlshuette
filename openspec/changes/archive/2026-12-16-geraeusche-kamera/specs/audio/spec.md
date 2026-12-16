## MODIFIED Requirements

### Requirement: Echte Tonaufnahmen für Tierrufe
Das Audio SHALL für Vogel- und Wildrufe, zu denen es eine Aufnahme gibt, ausschließlich kurze Ausschnitte echter, frei lizenzierter Aufnahmen abspielen, räumlich (Lautstärke nach Entfernung, Panorama). Nur Rufe ohne Aufnahme SHALL synthetisch erklingen. Es SHALL keinen Umschalter zwischen Aufnahme und Synthese geben.

#### Scenario: Waldkauz mit Aufnahme
- **WHEN** nachts der Waldkauz ruft
- **THEN** erklingt ein Ausschnitt einer echten Waldkauz-Aufnahme

#### Scenario: Umschalten
- **WHEN** man das Bedienfeld öffnet
- **THEN** gibt es keinen Knopf zum Umschalten auf Synthese

### Requirement: Bach und Schritte als Aufnahme
Der Bach SHALL als nahtlose Schleife einer echten Aufnahme erklingen (Ende und Anfang überblendet), gesteuert durch Pegel, Eis, Entfernung und Blickrichtung. Schritte im Schnee SHALL einzelne Schritte aus einer Aufnahme spielen, nicht die ganze Aufnahme.

#### Scenario: Schleife ohne Knacken
- **WHEN** die Bach-Aufnahme von vorn beginnt
- **THEN** ist keine Naht und kein Knacken zu hören

#### Scenario: Ein Schritt
- **WHEN** man zu Fuß durch Pulverschnee geht
- **THEN** erklingt je Schritt genau ein aufgenommener Schritt
