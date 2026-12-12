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
