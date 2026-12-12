# photo-download Specification

## Purpose
Foto-Diskette für den Download der Hüttenfotos, ausschließlich auf der eigenen Server-Instanz.

## Requirements

### Requirement: Diskette nur auf der eigenen Instanz mit vorhandenem Download
Die sich drehende 3,5"-Diskette oben rechts SHALL nur in der Server-Variante erscheinen und nur, wenn `download.cgi` auf `POST probe=1` meldet, dass der Fotos-ZIP im Datenverzeichnis liegt. Lokaler Build und GitHub Pages MUST NOT eine Diskette zeigen.

#### Scenario: ZIP fehlt auf dem Server
- **WHEN** die Server-Seite geladen wird und der ZIP nicht vorhanden ist
- **THEN** bleibt die Diskette ausgeblendet

#### Scenario: ZIP vorhanden
- **WHEN** die Server-Seite geladen wird und der ZIP vorhanden ist
- **THEN** erscheint die Diskette mit Anzahl und Größe der Fotos

### Requirement: Passwortgeschützter Download
Der Download SHALL über ein Python-CGI (ohne PHP) nur per HTTPS-POST mit korrektem Passwort möglich sein; das Passwort wird gegen einen scrypt-Hash geprüft, Fehlversuche werden gebremst, ZIP und Hash liegen außerhalb des Web-Verzeichnisses.

#### Scenario: Falsches Passwort
- **WHEN** ein falsches Passwort eingegeben wird
- **THEN** antwortet der Server mit 403 und die Seite zeigt „Falsches Passwort“

### Requirement: Foto-Export
`export_photos.py` SHALL die Fotos-Mediathek nur lesend nutzen, alle Fotos des Albums „Karlshütte_NovDez_2026“ ohne Videos als JPEG exportieren und ZIP plus JSON (Anzahl, MB, Zeitraum, Album) schreiben.

#### Scenario: Export
- **WHEN** der Export läuft
- **THEN** entstehen ZIP und JSON, die Mediathek bleibt unverändert
