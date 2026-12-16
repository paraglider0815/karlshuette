## ADDED Requirements

### Requirement: Bewohner öffnen Türen
Bewohner SHALL die Hüttentür und die Klotür öffnen, wenn sie hinaus- oder hineingehen, und die Tür SHALL danach wieder zufallen. Im Zu-Fuß-Modus SHALL keine Tür von selbst aufgehen.

#### Scenario: Hinausgehen
- **WHEN** ein Bewohner die Hütte verlässt
- **THEN** geht die Hüttentür nach innen auf, er tritt heraus, und sie fällt hörbar zu

#### Scenario: Klo
- **WHEN** ein Bewohner das Klo betritt oder verlässt
- **THEN** geht die Klotür nach außen auf und wieder zu
