## ADDED Requirements

### Requirement: Setzung des Neuschnees
Die Schneedecke SHALL Neuschnee je Feld in Szenenzeit setzen lassen: Die Höhe nimmt ohne Tauen in Stunden bis Tagen um etwa die Hälfte des Neuschnees ab, bei milder Temperatur schneller.

#### Scenario: Nach dem Schneefall
- **WHEN** nach kräftigem Schneefall einen Szenentag lang kein Schnee fällt und Frost herrscht
- **THEN** ist die Schneedecke deutlich niedriger als direkt nach dem Schneefall

### Requirement: Harsch
Die Schneedecke SHALL Harsch bilden, wenn ihre Oberfläche durch Tauen, Sonne oder Regen nass wurde und danach friert. Harsch SHALL glänzen und in der Sonne glitzern, beim Gehen härter knirschen, das Einsinken zu Fuß und für leichte Tiere verringern und flachere Trittsiegel erzeugen. Neuschnee SHALL den Harsch zudecken.

#### Scenario: Tauen und Frost
- **WHEN** auf Tauwetter eine Frostnacht folgt
- **THEN** zeigt die Statuszeile Harsch, und man sinkt zu Fuß kaum noch ein

### Requirement: Altschnee wird grau
Die Schneedecke SHALL je Feld mit der Zeit verschmutzen, unter Baumkronen durch Nadeln und Rinde stärker, beim Tauen sammelt sich der Schmutz an der Oberfläche. Neuschnee SHALL die Verschmutzung zudecken.

#### Scenario: Tage ohne Neuschnee
- **WHEN** mehrere Szenentage kein Schnee fällt
- **THEN** wird die Schneedecke grauer, unter den Bäumen fleckig mit Nadeln

### Requirement: Sonnenlicht auf der Schneedecke
Die Oberseiten der Schneedecke SHALL nach oben zeigende Normalen haben und direktes Sonnen-, Mond- und Lampenlicht sowie Schatten empfangen.

#### Scenario: Sonne auf Schnee
- **WHEN** die Sonne auf die Schneedecke scheint
- **THEN** ist die besonnte Oberseite heller als eine beschattete, und Schatten von Hütte und Bäumen sind sichtbar
