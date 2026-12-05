# Karlshütte – Voxel-Szene · Stand 2026-12-05

Animierte 3D-Voxel-Szene der Karlshütte (Holzwald, Bad Rippoldsau-Schapbach) mit Tag-Nacht-Zyklus.

## Starten
- **Einzeldatei:** `dist/karlshuette.html` per Doppelklick öffnen (alles eingebettet, offline).
- **Entwicklung:** `python3 -m http.server 8777` im Projektordner, dann http://127.0.0.1:8777/
- Nach Änderungen an `src/` die Einzeldatei neu bauen: `python3 build.py`
- URL-Parameter zum Testen: `?t=19.5` (Uhrzeit), `&season=summer`, `&pause`, `&notour`, `&nointro`, `&view=theta,phi,radius`
- Beim Aufruf: Anflug aus 90 m Entfernung, 24 s lang gleichmäßig heranzoomen, dann nahtlos in die Kamerafahrt (Konstanten `INTRO_*` in `src/main.js`). Maus/Touch bricht den Anflug ab.

## Diskette „Bilder Karlshütte 12_2026“ (Foto-Download)
- Sich drehende Diskette oben rechts; Klick lädt `dist/Bilder_Karlshuette_12_2026.zip` (muss neben `karlshuette.html` liegen).
- ZIP erzeugen: `python3 export_photos.py` (Standard: alle Fotos des Fotos-Albums „Karlshütte_NovDez_2026“, auch weiter entfernte, ohne Videos, HEIC→JPEG), danach `python3 build.py`.
- Optional: `--radius 10` (nur Album-Fotos im Umkreis), `--album "" --von JJJJ-MM-TT --bis JJJJ-MM-TT --radius 10` (ohne Album).
- Stand 2026-12-05: Album mit 138 Fotos (29.11.–02.12.2026, davon 32 am Mummelsee ~19 km entfernt) exportiert → ZIP 810 MB.

## Aufbau
- `src/hut.js` – Hütte, Voxel 12,5 cm (Giebel, Fenster, Tür, Schilder, Kamin, Tonnen; Rückseite 2 Fenster; Dach mit Schneefang und 2 PV-Modulen zur Böschung, keine Dachfenster)
- `src/world.js` – Umgebung nach echten Geodaten: Gelände aus EU-DEM, Wege/Bäche/Felsen/Gebäude aus OSM, Lichtung nach Satellitenbild; Detailwelt 25 cm, Fernbereich 1 m (±180 m), Horizont 6 m (±720 m), Baumvarianten für Instancing
- `src/geo.js` + `src/geodata.js` (generiert) – Drehung real→Szene (Türseite = NNO), Höhenabfrage, Linien-Index
- `tools/fetch_dem.py` (→ `geo/dem.json`, OpenTopoData EU-DEM) und `tools/make_geodata.py` (`geo/osm.xml` + DEM → `src/geodata.js`)
- `src/sky.js` – echter Sonnen-/Mondstand für 48,44° N, Himmelsfarben, Sterne, Wolken
- `src/fx.js` – Kaminrauch, Lagerfeuer, Schneefall, Glühwürmchen
- `src/audio.js` – prozedurale Klangkulisse (Web Audio, keine Dateien): Wind/Rauschen (stärker weit draußen), Bach (Winter halb vereist), Lagerfeuer (Entfernung + im Bild/außerhalb, Stereo-Panorama), Vögel (Sommer: Buchfink, Amsel, Meise, Rotkehlchen, Specht, Morgenchor; Winter: Meise, Kolkrabe, Schnee vom Ast), nachts Waldkauz, Sommernacht Grillen. Start nach erstem Klick/Tastendruck (Browser-Regel), Schalter „Ton“, `?mute`. Test: `__sound.debug()` in der Konsole
- `src/main.js` – Renderer, Kamera (Kamerafahrt als Ellipse in der Lichtung), Lichtplan der Hütte, UI

## Vorlagen
Eigene Fotos (Fotos-Mediathek, Besuche Jan. 2024/2025/2026, GPS 48.4366, 8.2711) und
ferienhuetten-schwarzwald.de/karlshuette.html. Die Fotos sind NICHT in der Szene eingebettet.

## Offene Ideen
- Position der Rückseitenfenster aus Innenfotos geschätzt
- Lage von Feuerstelle, Picknickgarnitur, Holzpolter und Graben nach Fotos geschätzt (nicht in OSM)
- Neuer Stand (Geodaten) noch nicht auf <EIGENER-SERVER> hochgeladen
- Tiere (Reh in der Dämmerung), Mondphasen

## Backup
- `backup/2026-12-05_vor-geodaten.tar.gz` – Stand vor dem Geodaten-Umbau

## Online: https://<EIGENER-SERVER> (Hoster)
- SSH (Schlüssel): `ssh <SSH-BENUTZER>@<HOST>`; Web: `/home/sites/<SITE-ID>/web/<EIGENER-SERVER>/` (index.html, download.cgi, .htaccess, robots.txt)
- ZIP + Passwort-Hash außerhalb des Webs: `/home/sites/<SITE-ID>/karlshuette-data/` (Bilder_Karlshuette_12_2026.zip, config.json mit scrypt-Hash – Passwort nie im Klartext ablegen)
- Download nur per Passwort über `download.cgi` (Python-CGI, kein PHP; PHP im Ordner per .htaccess gesperrt). HTTPS per Let's Encrypt (Hoster), http→https, HSTS, noindex.
- Aktualisieren: `python3 export_photos.py && python3 build.py --server && rsync -rlt dist/server/ <SSH-BENUTZER>@<HOST>:/home/sites/<SITE-ID>/web/<EIGENER-SERVER>/ && rsync -rlt --partial dist/Bilder_Karlshuette_12_2026.zip <SSH-BENUTZER>@<HOST>:/home/sites/<SITE-ID>/karlshuette-data/` (danach `chmod 755 download.cgi`, `chmod 640` ZIP)
- Passwort ändern: neues Passwort per stdin an das scrypt-Snippet (siehe Verlauf) → `config.json` neu schreiben.
