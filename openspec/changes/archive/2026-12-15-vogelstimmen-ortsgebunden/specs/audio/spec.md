## ADDED Requirements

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
