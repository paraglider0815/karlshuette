# Karlshütte – Voxel-Szene · Stand 2026-12-05

Animierte 3D-Voxel-Szene der Karlshütte (Holzwald, Bad Rippoldsau-Schapbach) mit Tag-Nacht-Zyklus.

## Starten
- **Einzeldatei:** `dist/karlshuette.html` per Doppelklick öffnen (alles eingebettet, offline).
- **Entwicklung:** `python3 -m http.server 8777` im Projektordner, dann http://127.0.0.1:8777/
- Nach Änderungen an `src/` die Einzeldatei neu bauen: `python3 build.py`
- Projektbeschreibung mit Screenshots: `README.md` (Bilder in `docs/img/`, erzeugt mit Headless-Chrome und `?hideui`)
- URL-Parameter zum Testen: `?t=19.5` (Uhrzeit), `&season=summer`, `&pause`, `&notour`, `&nointro`, `&view=theta,phi,radius`, `&target=x,y,z`, `&inside`, `&hideui`, `&weather=…`
- Beim Aufruf: Anflug aus 90 m Entfernung, 24 s lang gleichmäßig heranzoomen, dann nahtlos in die Kamerafahrt (Konstanten `INTRO_*` in `src/main.js`). Maus/Touch bricht den Anflug ab.

## Diskette „Bilder Karlshütte 12_2026“ (Foto-Download)
- Sich drehende Diskette oben rechts; Klick lädt `dist/Bilder_Karlshuette_12_2026.zip` (muss neben `karlshuette.html` liegen).
- ZIP erzeugen: `python3 export_photos.py` (Standard: alle Fotos des Fotos-Albums „Karlshütte_NovDez_2026“, auch weiter entfernte, ohne Videos, HEIC→JPEG), danach `python3 build.py`.
- Optional: `--radius 10` (nur Album-Fotos im Umkreis), `--album "" --von JJJJ-MM-TT --bis JJJJ-MM-TT --radius 10` (ohne Album).
- Stand 2026-12-05: Album mit 138 Fotos (29.11.–02.12.2026, davon 32 am Mummelsee ~19 km entfernt) exportiert → ZIP 810 MB.

## Aufbau
- `src/hut.js` – Hütte, Voxel 12,5 cm (Giebel, Fenster, Tür, Schilder, Kamin, Tonnen; Rückseite 2 Fenster; Dach mit Schneefang und 2 PV-Modulen zur Böschung, keine Dachfenster)
- `src/world.js` – Umgebung nach echten Geodaten: Gelände aus EU-DEM, Wege/Bäche/Felsen/Gebäude aus OSM, Lichtung nach Satellitenbild; Detailwelt 25 cm, Fernbereich 1 m (±180 m), Horizont 6 m (±720 m), Baumvarianten für Instancing
- `src/outbuildings.js` – Holzschopf und Klohäuschen (Tür zur Böschung) im Feinraster (12,5 cm) mit Innenraum, Dach jeweils als eigenes Gitter (wird mit dem Hüttendach ausgeblendet). Schopf: Bretterboden, Brennholz links/hinten, Mittelpfosten, Hackklotz, Regal mit Pfanne, Grillrost, Schaufeln, Bügelsäge, Karton mit Anfeuerholz, Luftspalten, ein Türflügel offen. Klo: Sitzbank mit runder Klappe und hochgeklapptem Holzsitz, Rundholz mit roten Haken und Klopapier, A-Streben, Fenster oben, Gießkanne, Besen, Laterne
- `src/geo.js` + `src/geodata.js` (generiert) – Drehung real→Szene (Türseite = NNO), Höhenabfrage, Linien-Index
- `tools/fetch_dem.py` (→ `geo/dem.json`, OpenTopoData EU-DEM) und `tools/make_geodata.py` (`geo/osm.xml` + DEM → `src/geodata.js`)
- `src/sky.js` – echter Sonnen-/Mondstand für 48,44° N, Himmelsfarben, Sterne, Wolken
- `src/weather.js` – **Wetter** (Wechsel bei „Auto“ alle 3–10 Szenenstunden): Lagen klar, bewölkt, Schnee/Regen, Nebel, Sturm, Gewitter (nur Sommer); „Auto“ wechselt alle 70–160 s, weiche Übergänge. **Wind** aus WSW mit wandernder Richtung und Böen (bis ca. 20 m/s im Sturm). **Schneedecke** (Neuschnee) wächst bei Schneefall und taut bei Sonne; **Nässe** bei Regen. Shader-Baustein `weatherize()`: frischer Schnee auf freien Oberseiten (Mesher-Attribut `aSky`, unter Dach/Bäumen kein Schnee), dunklere nasse Flächen, Bäume biegen sich im Wind (Instanz-Fichten und nahe Bäume über Fußpunkt-Attribut). Blitze mit Donner (verzögert nach Entfernung). Test: `?weather=sturm|nieder|nebel|klar|wolkig|gewitter`, Konsole `__weather`
- `src/snowpack.js` – **Schneedecke mit echter Höhe** (nur Winter): je 25-cm-Feld der Detailzone eine Schneehöhe; Untergrund = höchste freie Oberseite (Gelände, Bänke, Dächer; Dachschnee wird mit dem Dach ausgeblendet; unter Kronen und auf Wasser keine Decke). Wächst bei Schneefall in **Szenenzeit** (bis ca. 4,5 cm/h, Pause = Stillstand, Zeitraffer = schneller), **Verwehungen** im Windschatten (bis 4 m gegen den Wind geprüft, massenerhaltend), Abtrag an windexponierten Stellen ab 7 m/s, Tauen bei Sonne, Dach max. 35 cm, sonst max. 1,6 m, läuft am Rand der Detailzone aus. **Fußspuren**: alle 1–3,5 Szenenstunden (7–23 Uhr) geht jemand einen Trampelpfad (Feuerstelle, Klo, Schopf, Bach) und tritt Schritt für Schritt Abdrücke, die danach wieder zuschneien. Darstellung: feste Geometrie, Höhe im Vertex-Shader aus zwei Float-Texturen (6,25-cm-Stufen); Simulation 5×/s, Windschatten 32 Zeilen pro Bild. Konsole: `__snow` (meanCm, maxCm)
- `src/fx.js` – Kaminrauch, Lagerfeuer (beide mit Wind), Schneeflocken über echtem Gelände (Höhenkarte) mit Winddrift und Wirbeln, Schneefegen am Boden bei Sturm, Regenschlieren, Schnee stäubt bei Böen von den Fichten, Glühwürmchen
- `src/audio.js` – prozedurale Klangkulisse (Wind/Regen/Donner aus dem Wetter) (Web Audio, keine Dateien): Wind/Rauschen (stärker weit draußen), Bach (Winter halb vereist), Lagerfeuer (Entfernung + im Bild/außerhalb, Stereo-Panorama), Vögel (Sommer: Buchfink, Amsel, Meise, Rotkehlchen, Specht, Morgenchor; Winter: Meise, Kolkrabe, Schnee vom Ast), nachts Waldkauz, Sommernacht Grillen. Wind folgt der Wettersimulation, Sturmheulen ab ca. 8 m/s, Regenrauschen, Donner. Start nach erstem Klick/Tastendruck (Browser-Regel), Schalter „Ton“, `?mute`. Test: `__sound.debug()` in der Konsole
- `src/main.js` – Renderer, Kamera, Lichtplan der Hütte, UI. **Kamerafahrt** über 16 Wegpunkte (`TOUR`: Türseite, Holzschopf (+ innen), Holzpolter, Wegkreuzung mit Brennholzstapeln, Dach mit PV, Böschung mit Bächlein, Feuerstelle, Klohäuschen (+ innen), drei Innenansichten der Hütte mit abgenommenem Dach, Überblick), ca. 200 s je Runde, Höhen über Gelände; Debug: `__tour.at(i)`, `__state.tourT`
- **Innenraum** (Knopf „Innenraum“ bzw. Taste i): Dach, Decke, Dachboden und Rinnen liegen in `hut.roof` und werden ausgeblendet. Einrichtung nach Innenfotos: Eckbank + Tisch mit Lampe/Kerzen, Bett mit Schlafsack, Kommode unter dem Rückfenster, Garderobe, Geschirrregal, Küche mit Fliesen, weißem Holzherd, Ofenrohr durch die Giebelwand, Hitzeschild, Wäscheständer, steile Treppe zum Dachboden mit Luke, Hocker; Dachboden mit Matratzen

## Vorlagen
Eigene Fotos (Fotos-Mediathek, Besuche Jan. 2024/2025/2026, GPS 48.4366, 8.2711) und
ferienhuetten-schwarzwald.de/karlshuette.html. Die Fotos sind NICHT in der Szene eingebettet.

## Offene Ideen
- Hütte steht auf einem kleinen ebenen Plateau (bis an den Erdweg, kurze Kante); Höhe/Ausdehnung geschätzt
- Position der Rückseitenfenster aus Innenfotos geschätzt; Möbelmaße im Innenraum aus Fotos geschätzt
- Lage der Brennholzstapel an der Wegkreuzung nach Foto geschätzt
- Lage von Feuerstelle, Picknickgarnitur, Holzpolter und Graben nach Fotos geschätzt (nicht in OSM)
- Tiere (Reh in der Dämmerung), Mondphasen

## Versionierung
- GitHub (privat): https://github.com/paraglider0815/karlshuette – ohne `dist/` und `backup/` (Foto-ZIP bleibt lokal)

## Backup
- `backup/2026-12-05_vor-geodaten.tar.gz` – Stand vor dem Geodaten-Umbau

## Online: https://<EIGENER-SERVER> (Hoster)
- SSH (Schlüssel): `ssh <SSH-BENUTZER>@<HOST>`; Web: `/home/sites/<SITE-ID>/web/<EIGENER-SERVER>/` (index.html, download.cgi, .htaccess, robots.txt)
- ZIP + Passwort-Hash außerhalb des Webs: `/home/sites/<SITE-ID>/karlshuette-data/` (Bilder_Karlshuette_12_2026.zip, config.json mit scrypt-Hash – Passwort nie im Klartext ablegen)
- Download nur per Passwort über `download.cgi` (Python-CGI, kein PHP; PHP im Ordner per .htaccess gesperrt). HTTPS per Let's Encrypt (Hoster), http→https, HSTS, noindex.
- Aktualisieren: `python3 export_photos.py && python3 build.py --server && rsync -rlt dist/server/ <SSH-BENUTZER>@<HOST>:/home/sites/<SITE-ID>/web/<EIGENER-SERVER>/ && rsync -rlt --partial dist/Bilder_Karlshuette_12_2026.zip <SSH-BENUTZER>@<HOST>:/home/sites/<SITE-ID>/karlshuette-data/` (danach `chmod 755 download.cgi`, `chmod 640` ZIP)
- Passwort ändern: neues Passwort per stdin an das scrypt-Snippet (siehe Verlauf) → `config.json` neu schreiben.
