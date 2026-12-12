# snowpack Specification

## Purpose
Schneedecke mit echter Höhe auf Boden, Objekten, Dächern und Bäumen.

## Requirements

### Requirement: Schneedecke mit Höhe
Je 25-cm-Feld SHALL eine Schneehöhe simuliert werden: Zuwachs bei Schneefall in Szenenzeit, Verwehungen im Windschatten (massenerhaltend), Abtrag im Luv, Tauen durch Sonne/Wärme/Regen; max. 1,6 m am Boden.

#### Scenario: Zeitraffer bei Schneefall
- **WHEN** es im Zeitraffer schneit
- **THEN** wächst die Schneedecke sichtbar

### Requirement: Schneehauben statt Wände
Auf erhöhten Flächen (Tisch, Bänke, Steine, Dachränder) SHALL der Schnee an der Kante nur ca. 12 cm hoch liegen und nach innen ansteigen; zwischen Bodenfeldern ist der Höhenunterschied begrenzt, sodass keine senkrechten Schneewände entstehen.

#### Scenario: Tisch im Schnee
- **WHEN** viel Schnee gefallen ist
- **THEN** liegt auf dem Tisch eine gewölbte Haube, keine Wand

### Requirement: Wechten, Verwehungen, Windgangeln
An Kanten mit Absturz SHALL im Lee eine Wechte wachsen (bis ca. 0,6 m), die taut oder abbricht; Verwehungen reichen bis ca. 7 m hinter Hindernisse; auf windgepacktem Schnee entstehen Windgangeln.

#### Scenario: Wind bei Schneefall
- **WHEN** es bei Wind schneit
- **THEN** wachsen Wechten an Leekanten

### Requirement: Schmelzen am Lagerfeuer
In der Nähe des Lagerfeuers SHALL Schnee schmelzen und Neuschnee nicht liegen bleiben (bis ca. 2,5 m).

#### Scenario: Feuer brennt
- **WHEN** das Lagerfeuer brennt
- **THEN** taut der Schnee rund um die Feuerstelle

### Requirement: Fußspuren
Entlang der Trampelpfade SHALL ab und zu jemand gehen und Abdrücke hinterlassen, die wieder zuschneien; Tiere und der Spieler hinterlassen ebenfalls Spuren.

#### Scenario: Spaziergänger
- **WHEN** ein Spaziergang stattfindet
- **THEN** entstehen Schritt für Schritt Abdrücke

### Requirement: Dachschnee bis knapp 1 m
Auf Dächern SHALL Schnee bis ca. 95 cm liegen können; das geheizte Hüttendach taut bei Ofenwärme von unten.

#### Scenario: Viel Schnee
- **WHEN** lange Schneefall herrscht
- **THEN** liegt auf dem Dach eine dicke Schneedecke

### Requirement: Dachlawinen
Bei Dachlast ab ca. 20 cm SHALL Wärme (über −1 °C), Sonne, Ofenwärme oder Regen zufällig eine ganze Dachseite abrutschen lassen, ab ca. 80 cm auch bei Frost. Der Schnee rutscht sichtbar ab, fällt über die Traufe und bleibt als Wall unter der Traufe liegen; dazu Rauschen und dumpfer Aufprall; Eiszapfen an dieser Traufe reißen mit ab.

#### Scenario: Tauwetter mit Dachlast
- **WHEN** viel Schnee auf dem Dach liegt und es warm wird
- **THEN** rutscht eine Dachseite ab und unter der Traufe entsteht ein Schneewall

### Requirement: Schnee auf den Bäumen
Bäume SHALL eine eigene Schneelast tragen, die bei Schneefall wächst, bei Wind schnell abgeschüttelt wird (Sturm: ca. 15–30 s) und bei Wärme/Sonne/Regen taut; beim Abschütteln stäuben Schneewolken aus den Kronen, die Kronen werden fleckig wieder grün.

#### Scenario: Sturm nach Schneefall
- **WHEN** verschneite Bäume in einen Sturm geraten
- **THEN** verlieren sie ihren Schnee innerhalb von Sekunden mit sichtbaren Schneewolken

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
