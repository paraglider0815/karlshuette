# sky-daylight Specification

## Purpose
Tag/Nacht-Wechsel mit echtem Sonnen- und Mondstand, Himmel, Sternen, Wolken und den Lichtern der Hütte.

## Requirements

### Requirement: Echter Sonnenstand
Sonne und Mond SHALL nach dem echten Stand für 48,44° N / 8,27° O (Winter/Sommer) laufen; Himmel mit Farbverlauf, Sterne um den Himmelspol, Mond mit Halo, Wolken.

#### Scenario: Dämmerung
- **WHEN** die Uhrzeit auf Sonnenuntergang gestellt wird
- **THEN** färbt sich der Himmel rosa/orange

### Requirement: Gedimmte Nachtlichter
Lichter (Fenster, Laterne, Innenraum) SHALL nachts gedämpft sein; Punktlichter werfen keine Schatten, daher MUST für Fensterlicht ein Spotlight nach außen-unten verwendet werden.

#### Scenario: Nachtansicht
- **WHEN** es Nacht ist
- **THEN** überstrahlen die Lichter die Szene nicht
