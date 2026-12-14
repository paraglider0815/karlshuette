## ADDED Requirements

### Requirement: Aufnahmen in der Einzeldatei
Der Build SHALL die Tonausschnitte aus `sounds/` in die Einzeldatei einbetten, sodass Aufnahmen auch offline und auf GitHub Pages ohne zusätzliche Dateien abspielbar sind.

#### Scenario: Offline
- **WHEN** die gebaute Einzeldatei ohne Netz geöffnet und Aufnahmen eingeschaltet werden
- **THEN** sind die echten Rufe zu hören
