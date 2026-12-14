# build-delivery Specification

## Purpose
Auslieferung der Szene als Browser-Seite in drei Varianten (lokale Einzeldatei, GitHub Pages, eigener Server), Versionsanzeige, Testserver und Schutz von Zugangsdaten.

## Requirements

### Requirement: Einzeldatei-Build
Das System SHALL mit `python3 build.py` eine einzelne HTML-Datei `dist/karlshuette.html` erzeugen, in der alle ES-Module als `data:`-URLs in der Import-Map eingebettet sind, sodass sie offline per Doppelklick läuft.

#### Scenario: Offline öffnen
- **WHEN** die Datei `dist/karlshuette.html` ohne Server im Browser geöffnet wird
- **THEN** lädt die Szene vollständig ohne Netzwerkzugriff

### Requirement: GitHub-Pages-Variante
Das System SHALL mit `python3 build.py --pages` die Datei `docs/index.html` für die öffentliche Live-Seite https://paraglider0815.github.io/karlshuette/ erzeugen; sie MUST NOT eine Foto-Diskette, Server-Adressen oder Hinweise auf den eigenen Server enthalten.

#### Scenario: Pages-Build
- **WHEN** `build.py --pages` ausgeführt wird
- **THEN** enthält `docs/index.html` keine Diskette und keinen Verweis auf den eigenen Server

### Requirement: Server-Variante
Das System SHALL mit `python3 build.py --server` das Verzeichnis `dist/server/` mit `index.html`, `download.cgi`, `.htaccess` und `robots.txt` für die eigene Instanz erzeugen.

#### Scenario: Server-Build
- **WHEN** `build.py --server` ausgeführt wird
- **THEN** liegen alle vier Dateien in `dist/server/`

### Requirement: Versionsanzeige
Die Seite SHALL dezent (kleine, halbtransparente Schrift unter dem Titel) die Versionsnummer aus der Datei `VERSION` und das Build-Datum anzeigen; ungebaut zeigt sie „dev“. Die Versionsnummer SHALL bei jeder Veröffentlichung erhöht werden.

#### Scenario: Gebaute Seite
- **WHEN** eine mit `build.py` erzeugte Seite geöffnet wird
- **THEN** steht unter dem Titel „v<VERSION> · <TT.MM.JJJJ>“

### Requirement: Keine Geheimnisse im Repository
Passwörter, Tokens, SSH-Benutzernamen und Serverpfade MUST NOT im Repository, in der Doku, in CLAUDE.md oder im Memory stehen; Serverdetails stehen nur in der lokalen, ignorierten Datei `DEPLOY.local.md`; das Download-Passwort liegt nur als scrypt-Hash auf dem Server. `dist/` und `backup/` MUST NOT committet werden.

#### Scenario: Commit prüfen
- **WHEN** Änderungen committet werden
- **THEN** enthält der Commit keine Serverdaten, kein Passwort und nichts aus `dist/` oder `backup/`

### Requirement: Veröffentlichen nur mit Freigabe
Commit, Push, Upload auf den eigenen Server und Löschen SHALL jeweils nur nach ausdrücklicher Freigabe im Chat erfolgen.

#### Scenario: Fertiges Feature
- **WHEN** ein Feature fertig und geprüft ist
- **THEN** wird nachgefragt, bevor committet, gepusht oder hochgeladen wird

### Requirement: Lokaler und LAN-Testserver
Für Tests SHALL ein lokaler Server auf 127.0.0.1 laufen; ein Test im lokalen Netz (Smartphone/Tablet) SHALL nur eine einzelne Kopie der gebauten Seite aus einem eigenen Verzeichnis ausliefern, nie den Projektordner, und nach dem Test beendet werden.

#### Scenario: Handy-Test
- **WHEN** auf dem Smartphone getestet werden soll
- **THEN** wird nur die Seitenkopie im LAN ausgeliefert und der Server danach gestoppt

### Requirement: Prüfung vor Fertigmeldung
Jede Änderung SHALL vor der Fertigmeldung im Browser (Chrome) mit Screenshot, Konsole ohne Fehler und Bildrate geprüft werden; Ziel sind ca. 60 FPS.

#### Scenario: Visuelle Änderung
- **WHEN** eine sichtbare Änderung gemeldet wird
- **THEN** liegt ein Screenshot-Nachweis vor und die Konsole ist fehlerfrei

### Requirement: Aufnahmen in der Einzeldatei
Der Build SHALL die Tonausschnitte aus `sounds/` in die Einzeldatei einbetten, sodass Aufnahmen auch offline und auf GitHub Pages ohne zusätzliche Dateien abspielbar sind.

#### Scenario: Offline
- **WHEN** die gebaute Einzeldatei ohne Netz geöffnet und Aufnahmen eingeschaltet werden
- **THEN** sind die echten Rufe zu hören
