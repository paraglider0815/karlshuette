## MODIFIED Requirements

### Requirement: Licht in Erdgeschoss und Dachboden getrennt
Das Licht im Erdgeschoss und im Dachboden SHALL unabhängig voneinander an- und ausgehen. Es SHALL dem folgen, was die Bewohner tun: unten Licht, solange dort jemand wach ist (Kochen, Lesen), oben Licht, wenn der obere Schläfer zu Bett geht oder aufsteht. Wenn beide schlafen, ist es dunkel. Durch die Deckenluke SHALL Licht vom einen ins andere Geschoss fallen.

#### Scenario: Schlafenszeit
- **WHEN** der obere Schläfer abends zu Bett geht
- **THEN** geht im Dachboden das Licht an (obere Giebelfenster leuchten) und nach einer Weile wieder aus

#### Scenario: Licht durch die Luke
- **WHEN** im Dachboden Licht brennt und die Innenansicht offen ist
- **THEN** liegt unter der Deckenluke ein Lichtfleck auf Treppe und Boden
