# walk-mode Specification

## Purpose
Zu Fuß durch die Welt, mit Maus/Tastatur, Touch und Stirnlampe.

## Requirements

### Requirement: Anflug und Minecraft-Steuerung
Der Zu-Fuß-Modus (Knopf, Taste F, `?walk`) SHALL mit einem Anflug über die Lichtung beginnen und dann Ich-Perspektive mit Minecraft-Steuerung bieten: WASD, Maus (Pointer Lock), Leertaste springen, Shift schleichen (nicht über Kanten), Strg/2× W sprinten, Esc Maus frei, F beenden.

#### Scenario: Start
- **WHEN** „Zu Fuß“ gewählt wird
- **THEN** fliegt die Kamera von oben herab und man steht vor der Hütte

### Requirement: Kollision und Gelände
Man SHALL mit Gelände, Gebäuden, Möbeln, Steinen und Stämmen kollidieren, Stufen bis 0,55 m automatisch nehmen, im Schnee einsinken und Fußspuren sowie Schrittgeräusche erzeugen; Grenze am Außenrand des Rings.

#### Scenario: Gegen die Hütte laufen
- **WHEN** man gegen die Hüttenwand läuft
- **THEN** bleibt man stehen

### Requirement: Touch-Steuerung
Auf Tablets/Smartphones SHALL es einen Joystick links, Umsehen per Wischen rechts, Knöpfe für Springen, Schleichen, Stirnlampe und Beenden geben; das Panel wird ausgeblendet.

#### Scenario: Smartphone
- **WHEN** der Modus auf einem Touch-Gerät gestartet wird
- **THEN** erscheinen Joystick und Knöpfe

### Requirement: Stirnlampe
Nachts (Sonne unter −3°) SHALL im Zu-Fuß-Modus automatisch eine Stirnlampe mit Lichtkegel leuchten, leicht nach unten geneigt und dem Blick folgend; Taste L bzw. Touch-Knopf schaltet um; der Lichtkegel ist bei Nebel und Schneefall stärker sichtbar.

#### Scenario: Nacht zu Fuß
- **WHEN** man nachts zu Fuß unterwegs ist
- **THEN** leuchtet die Stirnlampe den Weg vor einem aus
