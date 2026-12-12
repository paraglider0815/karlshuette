## ADDED Requirements

### Requirement: Raureif
Das Wetter SHALL im Winter eine Raureif-Last führen. Sie SHALL bei Nebel und Frost wachsen, in klaren Frostnächten schwach zunehmen und bei Sonne, Temperaturen über 0 °C und Wind abnehmen. Raureif SHALL an Bäumen sowie an Wänden, Zäunen und Kanten sichtbar sein, verstärkt auf der Windseite, nicht in Innenräumen.

#### Scenario: Nebel bei Frost
- **WHEN** im Winter mehrere Szenenstunden Nebel bei Frost herrscht
- **THEN** werden Bäume und windseitige Flächen weißlich bereift

#### Scenario: Wind schüttelt Raureif ab
- **WHEN** bei Raureif der Wind auffrischt
- **THEN** nimmt der Raureif ab und Eisstaub weht aus den Kronen

### Requirement: Inversion mit Nebelmeer
Das Wetter SHALL eine Lage „Inversion“ kennen: klar und windstill an der Hütte, milder als bei sonst klarem Himmel, geringer Dunst, und ein Nebelmeer unterhalb der Hütte, dessen Rand an den Hängen weich ausläuft und das nach Sonnenstand beleuchtet ist. Im Sommer SHALL das Nebelmeer nur am Morgen bestehen.

#### Scenario: Wintermorgen mit Inversion
- **WHEN** Inversion gewählt ist und die Kamera über die Lichtung hinausblickt
- **THEN** liegt im Tal ein Nebelmeer, aus dem die Höhenzüge ragen, während an der Hütte die Sonne scheint
