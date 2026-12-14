# hydro-ice Specification

## Purpose
Bach mit veränderlichem Pegel, Eis und Pfützen sowie Eiszapfen an allen Traufen, die wachsen, tropfen und abbrechen.

## Requirements

### Requirement: Bach mit Pegel
Der Bach SHALL einen Pegel haben, der mit Schmelzwasser und Regen steigt; bei Frost Eis; bei Regen Pfützen.

#### Scenario: Tauwetter
- **WHEN** Schnee schmilzt
- **THEN** steigt der Bachpegel und es bilden sich Pfützen

### Requirement: Eiszapfen
An allen Traufen SHALL Eiszapfen wachsen, wenn Dachschnee durch Sonne oder Ofenwärme schmilzt und an der Traufe gefriert; sie tauen über 0 °C, brechen bei Tauwetter oder Sturm ab, fallen und klirren.

#### Scenario: Sonniger Frosttag
- **WHEN** die Sonne auf verschneite Dächer bei Frost scheint
- **THEN** wachsen Eiszapfen

### Requirement: Versetztes Tropfen
Eiszapfen SHALL in eigenem, unregelmäßigem Takt tropfen; Tropfen MUST NOT an allen Zapfen gleichzeitig fallen.

#### Scenario: Tauwetter
- **WHEN** mehrere Zapfen tropfen
- **THEN** fallen die Tropfen zu unterschiedlichen Zeiten im Abstand von ca. 0,4–1,2 s je Zapfen

### Requirement: Kein Tropfen bei Frost ohne Schmelzwasser
Eiszapfen MUST NOT tropfen, wenn weder Schnee auf dem Dach liegt noch Tauwetter herrscht. Bei Frost SHALL Schmelzwasser an der Spitze gefrieren; Abtropfen SHALL bei Ofenwärme erst knapp unter 0 °C und in der Sonne erst ab etwa −5 °C möglich sein.

#### Scenario: Frostnacht, Ofen an
- **WHEN** es nachts −5 °C hat und der Ofen heizt
- **THEN** tropft kein Eiszapfen
