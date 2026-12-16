## MODIFIED Requirements

### Requirement: Baum-Detailgrad nach Kamera
Instanz-Bäume SHALL je nach Kameraabstand (mit Bildwinkel-Korrektur und Hysterese) zwischen 50 cm, 1 m und 2 m Voxelgröße wechseln; nur die nahe Stufe wirft Schatten.

#### Scenario: Heranzoomen
- **WHEN** die Kamera sich Bäumen nähert
- **THEN** werden diese feiner dargestellt

#### Scenario: Gestalt aus der Nähe
- **WHEN** man einen Baum bei der Hütte aus wenigen Metern ansieht
- **THEN** ist er fein aufgelöst (12,5 cm) und zeigt arttypische Einzelheiten (Rinde, Astform, Zapfen bzw. Feinzweige, Wurzelanläufe)

#### Scenario: Abwechslung
- **WHEN** man die Bäume um die Hütte vergleicht
- **THEN** unterscheiden sie sich in Wuchs (Schiefstand, Kronenform, Zwiesel, Spitze) und Färbung
