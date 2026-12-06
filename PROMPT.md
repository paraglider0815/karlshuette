# Prompt zum Reproduzieren der Karlshütte-Voxel-Szene (Stand 2026-12-05, mit Geodaten)

> Kopiere alles unterhalb der Linie in eine neue Claude-Code-Sitzung (Arbeitsordner `~/ai`).

---

Baue im Ordner `~/ai/karlshuette/` eine animierte 3D-Voxel-Szene der **Karlshütte** (Forsthütte im Holzwald, Bad Rippoldsau-Schapbach, Schwarzwald) für den Browser. Arbeite selbstständig bis zum Ende, prüfe jedes Ergebnis selbst in Chrome (Screenshots, Konsole, FPS) und frage nur bei Veröffentlichen/Löschen nach.

## Vorlagen
- Website: http://www.ferienhuetten-schwarzwald.de/karlshuette.html (nur 1 Außenfoto; Bilder NICHT in die Szene übernehmen).
- **Meine Fotos-Mediathek** (`~/Pictures/Fotos Library.photoslibrary`, nur lesend; `database/Photos.sqlite` mit `?mode=ro` öffnen oder vorher kopieren): Fotos im Umkreis von ~250 m um **48.43655 N, 8.27115 O** (Lage laut OpenStreetMap, way 1147356497, Grundriss ca. 9,0 × 5,4 m, Längsachse ca. 104°). Besuche: Jan. 2024, Jan. 2025, Jan. 2026. Achtung: 800 m westlich (48.4358, 8.2600) liegt die *Blitzhütte* – nicht verwechseln. Fotos per `sips` verkleinern, als Kontaktbögen sichten, als Vorlage nutzen, **nicht** in die Szene einbetten.

## Technik
- three.js r170 lokal in `vendor/three.module.min.js` (von unpkg), ES-Module per Import-Map (`three`, `voxel`, `hut`, `world`, `sky`, `fx`, `audio`, `geo`, `geodata`, `outbuildings`, `weather`).
- Dateien: `index.html`, `src/voxel.js` (Gitter, Farben/Rauschen, Mesher mit Face-Culling + Vertex-AO, Gruppen opak/Glas/Wasser, `snowPass`), `src/hut.js`, `src/world.js`, `src/sky.js`, `src/fx.js`, `src/audio.js`, `src/main.js`.
- `build.py --pages` erzeugt `docs/index.html` für GitHub Pages (ohne Foto-Diskette); `build.py` erzeugt `dist/karlshuette.html` als **Einzeldatei** (Module als `data:`-URLs in der Import-Map, läuft per Doppelklick offline).
- Lokaler Test: `python3 -m http.server 8777 --bind 127.0.0.1` (ggf. außerhalb der Sandbox starten).
- MeshLambertMaterial mit Vertexfarben, ACES-Tonemapping, PCF-Soft-Schatten (4096, ±34 m um das Ziel), FogExp2.
- URL-Parameter: `t` (Uhrzeit), `season=summer`, `pause`, `notour`, `nointro`, `mute`, `view=theta,phi,radius`. Debug: `window.__state`, `__orbit`, `__dbg()`, `__sound.debug()`, `__fps`.

## Hütte (Voxel 12,5 cm, lokal x = Längsachse West–Ost, z = Nord–Süd)
- Körper 56 × 36 Voxel (7 × 4,5 m), Steinsockel 2 Voxel, Wände bis Traufe ca. 2,6 m, Satteldach 45°, Firsthöhe ca. 5 m, Überstand 5 Voxel an den Trauf-, 6 an den Giebelseiten.
- Wände unten waagerechte Bohlen (2 Voxel je Bohle, Fuge dunkler), verwittert grau-braun (Süd 0x7d6956, Nord 0x6e5c4a, West 0x8c6a47, Ost 0x7a6552); Giebeldreieck senkrechte Schalung (heller) mit Deckleisten alle 4 Voxel; Eckbretter.
- Rote Falzziegel mit Reihenstruktur, verwitterte Einzelziegel, dunkler First, Ortgangbretter, Sparrenköpfe, sichtbare Pfetten (First, Mitte, Fuß) an beiden Giebeln, Bundbalken, Firstsäule, Eckpfosten mit Kopfbändern.
- **Westgiebel**: 4-Scheiben-Fenster (2×2 Sprossen) mit roten Vorhängen und Fensterbank, darüber 2 kleine Sprossenfenster links/rechts der Firstsäule, lange Tischbohle auf zwei Klötzen + Wandbank davor.
- **Ostgiebel**: 2 kleine Fenster, weißes Namensschild „Karls-Hütte“ darunter, **Edelstahlkamin** an der Südhälfte (Hitzeschild-Scheibe an der Wand, Verbindungsrohr, senkrechtes Rohr durch den Dachüberstand bis ca. 6,8 m, Ringe, Regenhaube), Fallrohre an beiden Ecken, zwei grüne Regentonnen an der Nordecke, Bank.
- **Südseite (Traufe)**: 6-Scheiben-Fenster (2×3) mit roten Vorhängen im Westteil, Tür mit Holzrahmen, Klinke, Trittstein, ForstBW-Schild (weiß mit grünem Schwung), Thermometer, Laterne neben der Tür, Rundholzbank rechts, kleiner Tisch links.
- **Rückseite (Böschung)**: zwei Fenster mit roten Vorhängen (aus Innenfotos): eins an der Essecke beim Tisch-Giebel, eins etwa in der Mitte über der Kommode; Küchenende ohne Fenster.
- Dach: **keine Dachfenster** (Fenster nur an den Stirnseiten bzw. Wänden), **zwei PV-Module** auf der Dachseite zur Böschung, zwei Reihen Schneefanghölzer je Seite, Regenrinnen beidseitig; im Winter fleckige Schneedecke (Rauschmaske, frei um den Kamin) und Eiszapfen.
- Glas = eigene Gruppe mit Emission (nachts warm, Vorhänge glühen rötlicher).
- **Innenraum** (Wände 2 Voxel: außen verwittert, innen helle Fichtenverschalung; Dielen, Deckenbalken): Essecke mit Eckbank an Giebel- und Rückwand, Tisch mit abgeschrägten Ecken, Akku-Lampe, Kerzen; Bett mit grünem Schlafsack unter dem Türseitenfenster; Kommode unter dem mittleren Rückfenster, Garderobe; Geschirrregal zwischen Fenster und Tür; Küche am Kamingiebel mit Fliesen, weißem Holzherd (Feuerschein), Ofenrohr durch die Wand zum Edelstahlkamin, Hitzeschild, Wäscheständer an der Decke, steile Treppe an der Giebelwand (Böschungsseite) zur Luke, Kisten, zwei Hocker mit schwarzen Kissen; Dachboden mit Matratzen und Firstsäulen. Rote Vorhänge mit weißen Tupfen innen an allen großen Fenstern.
- Dach, Decke, Dachboden und Rinnen als eigenes Mesh (`hut.roof`), per Knopf „Innenraum“/Taste i ausblendbar (Puppenhaus-Ansicht); kein Schnee im Innenraum und auf den PV-Modulen.

## Umgebung nach echten Geodaten
- **Ausrichtung**: Szene so gedreht, dass die Hütte achsenparallel liegt (aus OSM-Grundriss way 1147356497): Türseite (+z) zeigt nach NNO zum Erdweg, Kamingiebel (+x) nach WNW, Tisch-Giebel (−x) nach OSO, Böschung (−z) nach SSW. Sonne, Mond und Himmelspol werden mit derselben Drehung umgerechnet.
- `tools/fetch_dem.py`: EU-DEM 25 m über OpenTopoData (fein ±320 m / 20 m, grob ±1000 m / 100 m) → `geo/dem.json`. `geo/osm.xml`: OSM-API-Ausschnitt 8.2620,48.4310,8.2805,48.4420.
- `tools/make_geodata.py` → `src/geodata.js` (Höhen relativ zur Hütte, Wege mit Breite nach tracktype, Bäche inkl. Durchlässe, Felsen, Gebäude, Wasserfall, Hochsitze, Wegweiser). `src/geo.js`: Höhenabfrage `demAt`, Drehung, Linien-Index.
- `src/world.js`: Detailwelt 0,25 m (x −36…46, z −30…34), Fernbereich 1 m ±180 m, Horizont 6 m bis ±720 m (Kronendach). Gelände = DEM + leichtes Rauschen + Böschung hinter der Hütte + ebener Hüttenplatz; Wege aus OSM (Erdweg grade5 direkt vor der Tür, Schotterweg Schnepfenmoosweg, Sumpfweg), Absbach + kleiner Graben neben der Feuerstelle, Felsen und Wasserfall aus OSM.
- Die Hütte steht auf einem kleinen ebenen Plateau, das bis an den Erdweg reicht und mit einer kurzen Kante (ca. 1,2 m) ins Gelände übergeht.
- Holzschopf (OSM-Gebäude jenseits des Erdwegs, Doppeltür zum Weg) und Klohäuschen (OSM-Gebäude ca. 30 m OSO am Weg) an ihren echten Positionen; Feuerstelle und Picknickgarnitur vor dem Tisch-Giebel; Holzpolter am Erdweg, Brennholzstapel unter schwarzen Planen im Zwickel der Wegkreuzung, Wegweiser an der Kreuzung. Holzschopf hohl mit Bretterboden, Brennholz innen, Lattenspalten oben, Doppeltür mit Z-Strebe. Feuerstelle aus 10 großen roten Sandsteinbrocken mit Grillrost. Bächlein läuft immer am Fuß der Böschung hinter der Hütte entlang (nicht zur Feuerstelle).
- Lichtung nach Satellitenbild (Hütte + Streifen entlang des Erdwegs + Wiese beim Schopf), sonst dichter Fichtenwald; Birken/Buchen und Gestrüpp am Lichtungsrand. Kamerafahrt: Ellipse 15 × 8,5 m um (−3 / 2,5).
- Winter: Schnee, Fußspuren zur Feuerstelle, zum Klo, zum Schopf und zum Graben. Sommer: Gras, Blumen, Lupinen am Wegrand, Nadelstreu im Wald.
- Quellenangabe: © OpenStreetMap-Mitwirkende (ODbL), EU-DEM (Copernicus) via OpenTopoData.

## Nebengebäude mit Innenraum (`src/outbuildings.js`, Voxel 12,5 cm)
- Holzschopf (OSM-Position, Tür zur Wegseite, ein Flügel offen): Bretterboden auf Steinsockel, senkrechte Bretter mit Luftspalten und Querriegel, Mittelpfosten, Brennholz links und hinten aufgeschichtet, Hackklotz, Regal mit schwarzer Pfanne, Grillrost, Schaufeln, blaue Bügelsäge, Karton mit Anfeuerholz, Pultdach.
- Klohäuschen (OSM-Position, Tür zur Böschung, vom Weg abgewandt; Trampelpfad führt ums Klo herum): waagerechte Bretter, Sitzbank mit runder Holzklappe und hochgeklapptem Sitz, Rundholzpfosten mit roten Haken und Klopapier, A-Streben an der Rückwand, Fenster oben, Gießkanne, Besen, Laterne, Pultdach.
- Gelände unter beiden weitgehend eingeebnet; Dächer werden in der Innenansicht mit ausgeblendet; Kamerafahrt schaut in beide hinein.

## Tag/Nacht, Himmel, Effekte
- Echter Sonnenstand für 48,44° N / 8,27° O (Winter Deklination −20,6°, Sommer +21,8°), Mond ungefähr gegenüber (Vollmond). Himmels-Shader mit Farb-Keyframes nach Sonnenhöhe (Nacht → Dämmerung rosa/orange → Tag), Sonnenscheibe, Mond mit Kratern und Halo, 2600 funkelnde Sterne, die sich um den Himmelspol drehen, treibende Voxelwolken.
- Ein schattenwerfendes Richtungslicht (Sonne, nachts Mond, bläulich ca. 1,25), Hemisphärenlicht, nachts höhere Belichtung (bis 1,45).
- Hüttenleben: Fensterlicht (3 Punktlichter + Glas-Emission + Laterne) ab Dämmerung bis ca. 0:45 und morgens 6:15–9:30; Lagerfeuer (Voxel-Flammen, Funken, Rauch, flackerndes Licht) im Winter 16:20–22:30, im Sommer 19:50–23:55; Kaminrauch immer; Schneefall (Shader-Punkte); Sommernacht Glühwürmchen am Bach.

## Wetter, Wind, Schnee (`src/weather.js`)
- Wetterlagen klar / bewölkt / Schnee bzw. Regen / Nebel / Sturm / Gewitter (Sommer) mit weichen Übergängen; Auswahl im Panel (Auto, Klar, Schnee|Regen, Nebel, Sturm, Gewitter) und Statuszeile „Lage · Wind x m/s · Neuschnee y cm · nass“.
- Wind aus WSW (reale Richtung in Szene gedreht), langsame Richtungsänderung, Böen (Überlagerung + zufällige Stöße). Wirkt auf Bäume (Vertex-Biegung ∝ Höhe², Instanz-Fichten per instanceMatrix, nahe Bäume per Fußpunkt-Attribut), Schnee, Regen, Rauch, Feuer, Wolkenzug und Ton.
- Schneesimulation: bis 48 000 Flocken über einer Höhenkarte des Geländes, Drift aus aufsummiertem Wind, Wirbel je nach Windstärke, verschwinden am Boden. Neuschnee-Decke wächst bei Schneefall, taut bei Sonne; Shader legt sie fleckig (mit dem Wind wandernde Verwehungen) auf freie Oberseiten – der Mesher liefert pro Oberseite die Himmelssicht (frei / unter Nadeln halb / unter Dach nichts). Schneefegen am Boden ab ca. 6 m/s, Schnee stäubt bei Böen aus Fichtenkronen (mit Plopp-Geräusch).
- **Schneedecke mit echter Höhe** (`src/snowpack.js`): Schneehöhe je 25-cm-Feld über der höchsten freien Oberseite, wächst in Szenenzeit (Zeitraffer bringt über Nacht sichtbar Schnee), Verwehungen im Windschatten / Abtrag im Luv (massenerhaltend), Tauen, Dach max. 35 cm; Fußspuren entlang der Trampelpfade, die wieder zuschneien; Darstellung per Vertex-Shader aus Höhentexturen (feste Geometrie, 60 FPS).
- Regen als Schlieren in Fallrichtung, nasse Flächen dunkler; Nebel/Bewölkung über Fog-Dichte, grauen Himmel (Sonne/Mond/Sterne verschwinden), größere, tiefere, dunklere Wolken; Gewitter mit flackernden Blitzen (Himmel, Wolken, Licht) und verzögertem Donner.

## Kamera & Bedienung
- Eigene Orbit-Steuerung (Ziehen drehen, Rechtsklick/Shift verschieben, Scrollen/Pinch zoomen, Bodenkollision).
- **Anflug beim Laden**: Start 90 m entfernt, steil von oben (phi 0,72), 24 s gleichmäßig (logarithmisch) heranzoomen mit leichter Spirale, nahtlos in die Kamerafahrt; Maus/Touch bricht ab, Klicks aufs Bedienfeld nicht.
- **Kamerafahrt** über Wegpunkte (Catmull-Rom, an jedem Highlight kurz verweilen): Türseite → Holzschopf (+ innen) → Holzpolter → Wegkreuzung mit Brennholzstapeln → über die Lichtung → Dach mit PV → Böschung mit Bächlein → Feuerstelle → Klohäuschen (+ innen) → Hütte → drei Innenansichten mit abgenommenem Dach (Türseite, Küche, Essecke) → Überblick; Bahn gegen Baumstandorte geprüft, startet nach 10 s ohne Eingabe.
- Panel unten links (Glas-Optik, deutsch): Uhrzeit groß + Tagesphase + Monat (Januar/Juli), Zeit-Regler, Pause (Leertaste), Tempo langsam/normal/schnell (Tag = 480/180/50 s), Wetter, Winter/Sommer (baut die Welt neu), Kamerafahrt, Innenraum, Ton. Titel oben links „Karlshütte – Holzwald · Bad Rippoldsau-Schapbach · Schwarzwald“, Ladeanzeige. Start: Winter, 15:36.

## Klangkulisse (`src/audio.js`, Web Audio, keine Dateien)
- Start beim ersten Klick/Tastendruck (Hinweis pulsiert bis dahin), Schalter „♪ Ton an/aus“, Kompressor am Ausgang.
- Wind (böig, stärker beim Herauszoomen und im Winter), Rauschen in Nadeln/Blättern, Bach (springende Bandpässe, im Winter leiser), Lagerfeuer (Fauchen + Knackser) – Bach und Feuer nach Entfernung gedämpft, außerhalb des Bildes leiser, im Stereo dort, wo sie auf dem Schirm sind.
- Sommer: Buchfink, Amsel, Kohlmeise, Rotkehlchen, Buntspecht, Morgenchor um Sonnenaufgang, nachts Grillen. Winter: Kohlmeise, Rotkehlchen, Kolkrabe, Schnee rutscht vom Ast. Nachts in beiden Jahreszeiten Waldkauz.

## Diskette „Bilder Karlshütte 12_2026“
- Oben rechts eine sich drehende 3,5"-Diskette (CSS-3D: dunkelblau, Metallschieber, liniertes Etikett „Bilder Karlshütte“ / „12_2026“ in Handschrift, Rückseite mit Nabe; beim Überfahren schneller + Leuchten), darunter Anzahl/Größe.
- Klick lädt `Bilder_Karlshuette_12_2026.zip` (liegt neben `karlshuette.html` in `dist/`). Ohne ZIP: Hinweis „noch keine Bilder“ statt Download.
- `export_photos.py`: Fotos-Mediathek nur lesend; Quelle ist das Fotos-Album **„Karlshütte_NovDez_2026“** – alle Fotos daraus, auch weiter entfernte (z. B. Mummelsee), keine Videos. Optional `--radius` bzw. ohne Album Auswahl nach Zeitraum + Umkreis. HEIC → JPEG (Qualität 92), Dateinamen nach Aufnahmezeit, meldet Fotos, die nur in iCloud liegen. Schreibt ZIP + JSON (Anzahl, MB, Zeitraum, Album); `build.py` trägt das JSON in die Seite ein.
- Stand 2026-12-05: Album enthält 138 Fotos vom 29.11.–02.12.2026 (+1 Video, nicht exportiert) → ZIP ca. 810 MB.

## Abschluss
- `STATUS.md` mit Startanleitung, Aufbau und offenen Punkten anlegen.
- Prüfen: keine Konsolenfehler, ca. 60 FPS, Screenshots von Westgiebel (Mittag), Ostgiebel (Sonnenaufgang), Türseite (Nacht mit Feuer), Sommer, Vogelperspektive, Anflug.
