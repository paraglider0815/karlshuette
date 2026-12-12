# weather Specification

## Purpose
Wetterlagen mit weichen Übergängen, Wind mit Böen, Niederschlag als Schnee oder Regen und die Lufttemperatur.

## Requirements

### Requirement: Wetterlagen
Das System SHALL die Lagen klar, bewölkt, Schnee/Regen, Nebel, Sturm, Gewitter (Sommer) und Tauwetter mit weichen Übergängen bieten; „Auto“ wechselt von selbst.

#### Scenario: Lage wählen
- **WHEN** im Panel „Sturm“ gewählt wird
- **THEN** nimmt der Wind auf Sturmstärke zu und Schnee treibt

### Requirement: Wind
Wind aus WSW mit wandernder Richtung und Böen SHALL auf Bäume, Schnee, Regen, Rauch, Feuer, Wolken und Ton wirken.

#### Scenario: Böe
- **WHEN** eine Böe auftritt
- **THEN** biegen sich die Bäume stärker

### Requirement: Temperatur und Regenanteil
Das System SHALL eine Lufttemperatur führen; über 0 °C fällt Niederschlag anteilig als Regen; Tauwetter bringt milden Regen auf Schnee.

#### Scenario: Tauwetter
- **WHEN** „Tau“ gewählt wird
- **THEN** regnet es auf den Schnee und er taut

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
