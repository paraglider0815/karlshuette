# sky-daylight Specification

## Purpose
Tag/Nacht-Wechsel mit echtem Sonnen- und Mondstand, Himmel, Sternen, Wolken und den Lichtern der Hütte.

## Requirements

### Requirement: Echter Sonnenstand
Sonne und Mond SHALL nach dem echten Stand für 48,44° N / 8,27° O (Winter/Sommer) laufen; Himmel mit Farbverlauf, Sterne um den Himmelspol, Mond mit Halo, Wolken. Der Mond SHALL Phasen zeigen (Neumond bis Vollmond): Stand am Himmel, beleuchtete Fläche der Scheibe und Stärke des Mondlichts folgen dem Mondalter.

#### Scenario: Dämmerung
- **WHEN** die Uhrzeit auf Sonnenuntergang gestellt wird
- **THEN** färbt sich der Himmel rosa/orange

#### Scenario: Sichel
- **WHEN** der Mond wenige Tage alt ist
- **THEN** steht er abends nahe der untergegangenen Sonne als schmale Sichel, die zur Sonne hin beleuchtet ist, und die Nacht ist dunkel

#### Scenario: Vollmond
- **WHEN** Vollmond ist
- **THEN** geht der Mond etwa bei Sonnenuntergang auf, die Scheibe ist voll und die Szene hell beschienen

### Requirement: Gedimmte Nachtlichter
Lichter (Fenster, Laterne, Innenraum) SHALL nachts gedämpft sein; Punktlichter werfen keine Schatten, daher MUST für Fensterlicht ein Spotlight nach außen-unten verwendet werden.

#### Scenario: Nachtansicht
- **WHEN** es Nacht ist
- **THEN** überstrahlen die Lichter die Szene nicht
