# hut Specification

## Purpose
Die Karlshütte als Voxelmodell (12,5 cm) mit Außenansicht, Dach und begehbarem Innenraum nach Fotos.

## Requirements

### Requirement: Hüttenmodell nach Vorlage
Die Hütte SHALL als Voxelmodell (12,5 cm) mit Steinsockel, Bohlenwänden, 45°-Satteldach mit roten Falzziegeln, Schneefang, zwei PV-Modulen zur Böschung, Edelstahlkamin am Ostgiebel, Fenstern mit roten Tupfen-Vorhängen, ForstBW-Schild, Namensschild, Regentonnen, Bänken und Tisch nach den Fotos gebaut sein; das Dach MUST NOT Dachfenster haben.

#### Scenario: Außenansicht
- **WHEN** die Hütte von außen betrachtet wird
- **THEN** sind Giebel, Türseite und Rückseite mit den genannten Details zu sehen

### Requirement: Innenraum (Puppenhaus-Ansicht)
Dach, Decke und Dachboden SHALL per Knopf „Innenraum“ oder Taste i ausblendbar sein; innen SHALL Essecke, Bett, Kommode, Küche mit Holzherd, Treppe und Dachboden zu sehen sein, ohne Schnee im Innenraum.

#### Scenario: Innenraum zeigen
- **WHEN** „Innenraum“ gewählt wird
- **THEN** werden Dach und Dachschnee ausgeblendet und der Innenraum ist sichtbar

### Requirement: Fensterlicht
Fenster SHALL nachts warm leuchten; das Licht fällt als nach unten gerichteter Lichtkegel ins Freie und MUST NOT das eigene Dach anstrahlen; die Helligkeit ist gedämpft (keine Überstrahlung).

#### Scenario: Nacht
- **WHEN** es Nacht ist
- **THEN** leuchten die Fenster, das Dach bleibt dunkel

### Requirement: Licht in Erdgeschoss und Dachboden getrennt
Das Licht im Erdgeschoss und im Dachboden SHALL unabhängig voneinander an- und ausgehen. Es SHALL dem folgen, was die Bewohner tun: unten Licht, solange dort jemand wach ist (Kochen, Lesen), oben Licht, wenn der obere Schläfer zu Bett geht oder aufsteht. Wenn beide schlafen, ist es dunkel. Durch die Deckenluke SHALL Licht vom einen ins andere Geschoss fallen.

#### Scenario: Schlafenszeit
- **WHEN** der obere Schläfer abends zu Bett geht
- **THEN** geht im Dachboden das Licht an (obere Giebelfenster leuchten) und nach einer Weile wieder aus

#### Scenario: Licht durch die Luke
- **WHEN** im Dachboden Licht brennt und die Innenansicht offen ist
- **THEN** liegt unter der Deckenluke ein Lichtfleck auf Treppe und Boden
