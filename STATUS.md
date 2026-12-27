# Karlshütte – Voxel-Szene · Stand 2026-12-27

Animierte 3D-Voxel-Szene der Karlshütte (Holzwald, Bad Rippoldsau-Schapbach) mit Tag-Nacht-Zyklus.

## Starten
- **Einzeldatei:** `dist/karlshuette.html` per Doppelklick öffnen (alles eingebettet, offline).
- **Entwicklung:** `python3 -m http.server 8777` im Projektordner, dann http://127.0.0.1:8777/
- Nach Änderungen an `src/` die Einzeldatei neu bauen: `python3 build.py`
- Projektbeschreibung mit Screenshots: `README.md` (Bilder in `docs/img/`, erzeugt mit Headless-Chrome und `?hideui`)
- URL-Parameter zum Testen: `?t=19.5` (Uhrzeit), `&season=summer`, `&pause`, `&notour`, `&nointro`, `&view=theta,phi,radius`, `&target=x,y,z`, `&inside`, `&hideui`, `&weather=…`, `&wild=reh,hirsch,hase,maus,fuchs,wolf,vogel,eichhorn,bussard`, `&walk`
- Beim Aufruf: Anflug aus 90 m Entfernung, 24 s lang gleichmäßig heranzoomen, dann nahtlos in die Kamerafahrt (Konstanten `INTRO_*` in `src/main.js`). Maus/Touch bricht den Anflug ab.

## Diskette „Bilder Karlshütte 12_2026“ (Foto-Download)
- Sich drehende Diskette oben rechts, **nur in der Server-Variante** (eigene Instanz) und nur, wenn `download.cgi` auf `POST probe=1` meldet, dass der ZIP im Datenverzeichnis liegt (`body.hasdl`). Lokaler Build und GitHub Pages zeigen keine Diskette.
- ZIP erzeugen: `python3 export_photos.py` (Standard: alle Fotos des Fotos-Albums „Karlshütte_NovDez_2026“, auch weiter entfernte, ohne Videos, HEIC→JPEG), danach `python3 build.py`.
- Optional: `--radius 10` (nur Album-Fotos im Umkreis), `--album "" --von JJJJ-MM-TT --bis JJJJ-MM-TT --radius 10` (ohne Album).
- Stand 2026-12-05: Album mit 138 Fotos (29.11.–02.12.2026, davon 32 am Mummelsee ~19 km entfernt) exportiert → ZIP 810 MB.
- 2026-12-27: ZIP auf dem Server gelöscht (auf Wunsch); Diskette dort ausgeblendet. Lokale Kopie in `dist/`, wieder hochladen mit dem rsync-Befehl aus DEPLOY.local.md.

## Aufbau
- `src/hut.js` – Hütte, Voxel 12,5 cm (Giebel, Fenster, Tür, Schilder, Kamin, Tonnen; Rückseite 2 Fenster; Dach mit Schneefang und 2 PV-Modulen zur Böschung, keine Dachfenster)
- `src/world.js` – Umgebung nach echten Geodaten: Gelände aus EU-DEM, Wege/Bäche/Felsen/Gebäude aus OSM, Lichtung nach Satellitenbild; Detailwelt 25 cm, Ring 0,5 m (32 m breit), Fernbereich 1 m (±180 m), Horizont 6 m (±720 m), Baumvarianten für Instancing
- `src/outbuildings.js` – Holzschopf und Klohäuschen (Tür zur Böschung) im Feinraster (12,5 cm) mit Innenraum, Dach jeweils als eigenes Gitter (wird mit dem Hüttendach ausgeblendet). Schopf: Bretterboden, Brennholz links/hinten, Mittelpfosten, Hackklotz, Regal mit Pfanne, Grillrost, Schaufeln, Bügelsäge, Karton mit Anfeuerholz, Luftspalten, ein Türflügel offen. Klo: Sitzbank mit runder Klappe und hochgeklapptem Holzsitz, Rundholz mit roten Haken und Klopapier, A-Streben, Fenster oben, Gießkanne, Besen, Laterne
- `src/geo.js` + `src/geodata.js` (generiert) – Drehung real→Szene (Türseite = NNO), Höhenabfrage, Linien-Index
- `tools/fetch_dem.py` (→ `geo/dem.json`, OpenTopoData EU-DEM) und `tools/make_geodata.py` (`geo/osm.xml` + DEM → `src/geodata.js`)
- `src/sky.js` – echter Sonnen-/Mondstand für 48,44° N, Himmelsfarben, Sterne, Wolken
- `src/weather.js` – **Wetter** (Wechsel bei „Auto“ alle 3–10 Szenenstunden): Lagen klar, bewölkt, Schnee/Regen, Nebel, Sturm, Gewitter (nur Sommer); „Auto“ wechselt alle 70–160 s, weiche Übergänge. **Wind** aus WSW mit wandernder Richtung und Böen (bis ca. 20 m/s im Sturm). **Schneedecke** (Neuschnee) wächst bei Schneefall und taut bei Sonne; **Nässe** bei Regen. Shader-Baustein `weatherize()`: frischer Schnee auf freien Oberseiten (Mesher-Attribut `aSky`, unter Dach/Bäumen kein Schnee), dunklere nasse Flächen, Bäume biegen sich im Wind (Instanz-Fichten und nahe Bäume über Fußpunkt-Attribut). Blitze mit Donner (verzögert nach Entfernung). Test: `?weather=sturm|nieder|nebel|klar|wolkig|gewitter|tau|inversion`, Konsole `__weather`
- `src/snowpack.js` – **Schneedecke mit echter Höhe** (nur Winter): je 25-cm-Feld der Detailzone eine Schneehöhe; Untergrund = höchste freie Oberseite (Gelände, Bänke, Dächer; Dachschnee wird mit dem Dach ausgeblendet; unter Kronen und auf Wasser keine Decke). Wächst bei Schneefall in **Szenenzeit** (bis ca. 4,5 cm/h, Pause = Stillstand, Zeitraffer = schneller), **Verwehungen** im Windschatten (bis 4 m gegen den Wind geprüft, massenerhaltend), Abtrag an windexponierten Stellen ab 7 m/s, Tauen bei Sonne, Dach max. ca. 95 cm (geheiztes Hüttendach taut bei Ofenwärme von unten), sonst max. 1,6 m, läuft am Rand der Detailzone aus. **Fußspuren**: alle 1–3,5 Szenenstunden (7–23 Uhr) geht jemand einen Trampelpfad (Feuerstelle, Klo, Schopf, Bach) und tritt Schritt für Schritt Abdrücke, die danach wieder zuschneien. Darstellung: feste Geometrie, Höhe im Vertex-Shader aus zwei Float-Texturen (6,25-cm-Stufen); Simulation 5×/s, Windschatten 32 Zeilen pro Bild. Konsole: `__snow` (meanCm, maxCm)
- **Lagerfeuer mit Lebenszyklus** (`fireLife()` in `src/main.js`, Fenster Winter 16:18–22:30, Sommer 20:30–00:30 MESZ): anzünden (klein, dicker heller Qualm, der tief abzieht) → anwachsen → lodern (ab und zu nachgelegt: kurzes Aufflackern; wenig, dünner, schnell steigender Rauch) → herunterbrennen → **Glut** (pulsierende Glutstücke, rotes Licht, dünne Rauchfäden), die ca. 2,5 Szenenstunden nachglimmt. Phase in der Statuszeile. **Schnee schmilzt am Feuer**: Neuschnee im Umkreis von 2,5 m (`snowpack.setHeatSource`, Stärke nach Flamme + Glut), fester Boden um den Ring ausgetaut (nasse Erde, fleckiger Übergang), keine Schneehauben auf den Ringsteinen
- **Nachtlicht**: Fensterlicht als Lichtkegel (SpotLight) schräg nach unten ins Freie, damit es nicht durch den Dachüberstand die Stufen des Voxeldachs anstrahlt (Punktlichter werfen keine Schatten); Feuer 8,5 (Reichweite 9 m), Laterne 1,8, Innenlichter von außen gedämpft und nur bei abgenommenem Dach voll
- **Schneehauben und Abrutschen** (`snowpack.js`): auf erhöhten Flächen (Tisch, Bänke, Steine, Dachränder) an der Kante max. ca. 12 cm, je 25 cm nach innen ca. 20 cm mehr (`cap`); zwischen Bodenfeldern max. ca. 21 cm Höhenunterschied der Schneedecke (`_relax`), Wehen laufen als Hang aus statt als Wand
- **Dachlawinen** (`snowpack._roofSides`, `avalanche`, `_animSlides`): Dachflächen werden je Dach in Seiten nach Gefällerichtung gruppiert (`__snow.roofGroups`). Ab ca. 20 cm mittlerer Last lösen Wärme (über −1 °C), Sonne, Ofenwärme (Hüttendach) oder Regen zufällig eine ganze Seite, ab ca. 80 cm auch bei Frost. Der Schnee rutscht als Blöcke (je 25-cm-Feld) beschleunigt hangab, fällt über die Traufe, kippt und bleibt als Wall unter der Traufe liegen (Bodenschneedecke); Rauschen beim Abgehen, dumpfer Schlag beim Aufprall; Eiszapfen darunter reißen mit ab; danach 1,5–3,5 Szenenstunden Ruhe je Seite. Test: `__snow.avalanche(1)`, Protokoll `__snow.avLog`
- **Schnee auf den Bäumen**: eigene Last `__state.treeSnow` (0..1, Winterstart 0,85), wächst bei Schneefall (ca. 3 h kräftig = voll), Wind ab ca. 4 m/s schüttelt ihn in Echtzeit ab (Sturm: ca. 15–30 s), Sonne/Tauwetter/Regen tauen ihn. Die beim Aufbau eingesetzten Schnee-Voxel tragen das Mesher-Attribut `aSnw` (Untergrund Nadeln/Holz + zufällige Schwelle); der Shader der Bäume (`uWxTreeSnow`) färbt sie unterhalb der Last fleckig zu Nadeln bzw. Rinde zurück. Beim Abschütteln stäuben Schneewolken aus den Kronen (häufiger, je mehr Schnee und Wind)
- **Wechten** (`snowpack._cornices`): an Kanten mit Absturz (Dachtraufe/Ortgang, Tisch, Bänke, Steine) wächst im Lee bei Schneefall oder Schneetreiben ein Überhang (Platte + hängende Lippe, bis ca. 0,6 m), taut bei Wärme/Sonne, bricht ab und fällt nach unten. **Verwehungen** reichen bis ca. 7 m hinter Hindernisse; **Windgangeln** (feine Rippen quer zum Wind) auf windgepacktem Schnee, frischer Schnee deckt sie zu
- **Schneeabfang unter Bäumen** (`world.cover`, `snowpack.icpt`): Kronen von Fichte/Tanne fangen am Stamm fast allen Schnee ab, nach außen fleckig weniger (kahle Laubbäume ca. 30 %); Boden darunter zeigt Moos, Nadelstreu, dürres Gras; der Baumtrichter bleibt beim Abrutschen erhalten. Bei wenig Neuschnee bleibt unter der Krone ein grüner Ring frei, bei viel Schnee nur am Stamm
- **Kronenansatz**: ältere Fichten/Tannen unten kahl (Krone ab 35–60 % der Höhe, darunter Aststummel mit Bartflechten), ca. 12 % bis fast zum Boden beastet, Jungbäume bis 8 m bis unten benadelt
- **Auflösung nach Entfernung**: Baum-Detailstufen (0,5 / 1 / 2 m) richten sich nach der Entfernung **zur Kamera** (bis 65 m / 140 m, Sichtfeld berücksichtigt, 4 m Spielraum gegen Springen), alle 0,5 s neu verteilt (`updateTreeLod`, Konsole `__treeLod()`). **50-cm-Ring** (`buildMid`, `MID`) 32 m breit um die Detailwelt, Voxel 50 cm breit und 25 cm hoch (Halbstufen, `VoxelGrid.sy`), damit die Geländestufen so fein sind wie in der Detailwelt: Gelände, Wege, Bäche, Felsen, im Sommer Grasbüschel; Fernbereich (1 m) beginnt dahinter. Zu Fuß kann man bis in den Ring laufen
- **Zu Fuß** (`src/walk.js`, Knopf „Zu Fuß“, Taste F, `?walk`): Anflug über die Lichtung (9 s), dann Ich-Perspektive vor der Türseite. Steuerung wie Minecraft: WASD/Pfeile, Maus (Pointer Lock, Klick ins Bild), Leertaste springen (ca. 1,1 m), Shift schleichen (nicht über Kanten), Strg/2× W sprinten, Esc Maus frei, F beenden; Fadenkreuz, Sichtfeld 70°. **Stirnlampe**: nachts (Sonne unter −3°) automatisch an, Taste L bzw. 🔦 auf Touch schaltet um; SpotLight an der Stirn leicht nach unten, sichtbarer Lichtkegel aus 10 gestaffelten, weich auslaufenden Scheiben (stärker bei Nebel und Schneefall), Konsole `__lamp`. Kollision mit Gelände, Hütte, Schopf, Klo, Tisch, Steinen, Stämmen (Voxelgitter + Zylinder für Instanz-Bäume); Zweige, Farn, Gras durchlässig; Stufen bis 0,55 m automatisch; Grenze am Außenrand des 50-cm-Rings. Im Schnee sinkt man ca. 40 % ein, Fußspuren, Schrittgeräusche (Knirschen im Schnee). Hütte ist zu (Tür geschlossen), der Schopf offen. **Touch (Tablet/Smartphone)**: Joystick links (erscheint unter dem Daumen, bis zum Rand nach vorn = sprinten), rechts wischen zum Umsehen, Knöpfe Springen (halten), Schleichen (umschalten), ✕ beenden; Panel wird ausgeblendet. Konsole `__walk.status`
- **Inversion** (`inversion`, Knopf „Inversion“, im Sommer „Talnebel“): klar, windstill, oben mild (Winter +4 °C), Dunst ×0,45 (Fernsicht). `src/fogsea.js`: zwei große Nebelschichten ca. 70–125 m unter der Hütte (770–825 m ü. NN, je Ereignis neu), wogendes Rauschen, Ufer weich über eine DEM-Höhentextur (±720 m, dahinter nur Nebel), Licht nach Sonne, Gegenlicht. Im Sommer nur bis ca. 11 Uhr.
- **Raureif** (`weather.rime` 0..1, nur Winter): wächst bei echtem Nebel (fog > 0,35, ohne Niederschlag) und Frost (ca. 3 h kräftig), schwacher Reif in klaren Frostnächten (bis 0,35); Abbau durch Sonne, Wärme, Regen, Wind (Echtzeit, Eisstaub über `fx.puffs`). Shader in `weatherize()`: Nadeln rundum weißlich, Rinde/Wände/Gelände vor allem auf der Windseite (Hauptwind WSW, `uWxWd`), Innenräume per Quader ausgenommen (`uWxInMin/Max`: Hütte, Schopf, Klo; `inner` aus `outbuildings.js`).
- **Schnee altert** (`snowpack.js`): je Feld ungesetzter Neuschnee `nw` (setzt sich mit ca. 3,5–9 %/h, verliert dabei die Hälfte an Höhe) und Verschmutzung `dirt` (offen langsam, unter Kronen schneller, Wind und Tauen verstärken; Neuschnee deckt zu; Textur `texG`). Harsch global: `wetS` (Tauen, Sonne, Regen) gefriert unter −0,5 °C zu `crust`, Neuschnee darüber (`overCrust` ab 1–3 cm) verdeckt ihn → `crustVis`. Wirkung: Glitzern (Einzelkristalle aus vielen Richtungen, auf Harsch mehr) und Glanz im Snow-Shader, Einsinken zu Fuß 60 % → 94 % (`topAt`), Fuchs/Hase/Wolf laufen auf Harsch obenauf (`CRUST_K` in `wildlife.js`), flachere Trittsiegel, Schritt `stepcrust`. Status `snowpack.state`: Pulver, gesetzt, Harsch, Nassschnee, Altschnee.
- **Behoben**: Die Oberseiten der Schneedecke bekamen nie direktes Licht (Normale nach unten gedreht, weil die Ersetzung `normal *= faceDirection` vor dem Auflösen der Shader-Includes lief). Jetzt Ersetzung nach `normal_fragment_begin`; die Schneedecke ist in der Sonne heller und zeigt Schatten.
- **Temperatur** (`weather.temp`): Jahreszeit + Sonne + Wetterlage, klare Nächte kälter; über ca. +1 °C fällt Regen statt Schnee (`rainFrac`). Neue Wetterlage **Tauwetter** (`tau`, Knopf „Tau“ im Winter): mild, Regen auf Schnee
- `src/water.js` – **Bach mit veränderlichem Pegel**: Regen und Schmelzwasser (`snowpack.meltRate`) füllen einen Speicher, der mit ca. 3 Szenenstunden abfließt; der Bach steigt, trübt sich braun, schäumt und tritt über die flachen Ufer. Eis wächst bei Frost und taut/bricht bei Hochwasser auf. **Pfützen** auf dem Erdweg (vor allem in den Fahrspuren) füllen sich mit der Nässe und frieren bei Frost. Wasserflächen als Feldliste aus `buildWorld` (`world.water`), Pegel im Shader. Konsole `__hydro`
- `src/icicles.js` – **Eiszapfen** an allen Traufen (Hütte, Schopf, Klo; automatisch aus den Dachgittern bestimmt): wachsen, wenn Dachschnee durch Sonne oder Ofenwärme (nur Hütte) schmilzt und an der Traufe gefriert; tropfen (jeder Zapfen in eigenem, unregelmäßigem Takt), tauen über 0 °C, brechen bei Tauwetter/Sturm ab, fallen und klirren. Konsole `__ice.stats`
- `src/wildlife.js` – **Wild**: Rehe (meist einzeln, selten 2–3) kommen in der Dämmerung aus dem Wald, äsen und sichern auf der Lichtung, ziehen wieder ab; ein Fuchs schnürt nachts über die Lichtung, schnuppert an der Feuerstelle, Mäusesprung im Schnee, im Winter Bellschrei der Füchsin (Ranzzeit). Selten: nie Reh und Fuchs gleichzeitig, mehrere Minuten Pause zwischen Besuchen. Kommt die Kamera zu nah, flüchten sie (Reh mit Schrecklaut). Trittsiegel in der Schneedecke. Tagsüber selten: **Gimpel** (Winter, mit Weibchen) bzw. **Buchfinken** (Sommer), 1–3 Vögel, fliegen im Wellenflug ein, hüpfen und picken, fliegen bei Annäherung in eine Baumkrone ab; **Eichhörnchen** klettert einen Stamm herab, hüpft über den Boden, macht Männchen, klettert einen anderen Baum hinauf; **Mäusebussard** kreist hoch über der Lichtung und ruft (ohne Schattenwurf, gegen Flimmern). Auch sie nie gleichzeitig mit anderen Tieren, kaum bei Niederschlag. Neu (Change `wild-jagd`):
  - **Maus**: Wald- oder Rötelmaus, häufigste Art, meist Dämmerung/Nacht; im Winter auf der Schneeoberfläche (`snowpack.surfaceAt`), taucht ab.
  - **Feldhase**: selten, äst in kleinen Sprüngen, macht Männchen, duckt sich, flüchtet Haken schlagend.
  - **Rotwild**: Hirsch mit Geweih (im Winter mit Mähne, im Sommer Bast), zwei Hirsche oder Kahlwildrudel; Schrecken `stagbark`.
  - **Wolf**: sehr selten, nachts, trabt über die Lichtung, heult (`howl`), meidet Menschen ab 14 m.
  - Häufigkeit per `RATE` (Sekunden zwischen Besuchen) und Tageszeit-Aktivität; Begegnungs-Spawns (`_encounters`): Beute lockt passenden Räuber, `cool.enc` 120 s.
  - Jagd per `HUNT` (Reichweite, Erfolgsquote, Hetzdauer):
    - Wolf: Rotwild 10 %, Reh 18 %, Hase 12 %, Fuchs 0 %.
    - Fuchs: Hase 10 %, Maus 35 %.
    - Bussard: Maus 45 %.
  - Ablauf: anpirschen, Beute bemerkt den Räuber auf 8–20 m, Spurt bzw. Mäusesprung bzw. Stoßflug.
  - Große Beute wird nur außer Sicht im Wald geschlagen, Mäuse werden im Fang getragen.
  - `Animal` gilt bei hohem Tempo eher als angekommen; vorher konnten flüchtende Tiere ihr Ziel endlos umkreisen und alle weiteren Besuche blockieren. Zusätzlich Absicherung per Höchstdauer.
  - Test: `?wild=hirsch,maus`, Konsole `__wild.encounter('wolf','reh')`, `__wild.tame = true` (Kamera verscheucht nichts), `__wild.status`.
- **Vegetation nach den Fotos (Nov./Dez. 2026)**: Mischwald aus Fichte, Weißtanne (silbergraue Rinde, Astetagen, stumpfe Krone), Buchengruppen und Birken am Rand (auch im Instancing-Wald, `TREE_VARIANTS`); Moos am Stammfuß, tote untere Äste mit Bartflechten; junge Buchen mit rostbraunem Winterlaub, Fichten-/Tannen-Jungwuchs, Heidelbeer-Teppiche, Rippenfarn (immergrün), Adlerfarn (im Winter braun), Brombeere, Weidenröschen (Winter: Samenwolle), dürres Gras, Totholz mit Moos und Pilzen; Waldboden mit Moospolstern und Buchenlaub, unter dichten Kronen im Winter fleckig; Felsen bemoost; Klo-Dach mit Moos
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
- Mondphasen; weitere Tiere (Kolkraben im Flug, Wildschwein, Auerhuhn)
- Klang: echte Aufnahmen (seit v1.3, 14.12.2026): 18 Ausschnitte von Wikimedia Commons in `sounds/` (Quellen `sounds/CREDITS.md`, Pipeline `tools/make_sounds.py sounds/orig`, Originale lokal in `sounds/orig/`, gitignored). Tierrufe, Bach (nahtlose Schleife) und Schritte im Schnee (Einzelschritte) als Aufnahme, Rest synthetisch (seit v1.8 keine Synthese mehr für Rufe mit Aufnahme, kein Umschalter). Abspieler zum Vergleichen: `tools/sound-preview.html`. Release v1.3
- Auflösung nach Kameraentfernung: Baum-LOD nach Kamera und 50-cm-Ring umgesetzt; volle Kachel-LOD nur bei deutlich größerer Szene

## Anforderungen (OpenSpec)
- `openspec/specs/<fähigkeit>/spec.md`: alle Anforderungen (aus PROMPT.md und den Chat-Wünschen) als OpenSpec-Requirements mit Szenarien, 15 Fähigkeiten (build-delivery, photo-download, hut, outbuildings, terrain, vegetation, sky-daylight, weather, snowpack, hydro-ice, campfire, wildlife, camera-ui, walk-mode, audio). Prüfen: `openspec validate --specs`, Übersicht `openspec list --specs`. Neue Wünsche künftig als Change unter `openspec/changes/`.

## Versionierung
- Versionsnummer: Datei `VERSION` (bei jeder Veröffentlichung erhöhen); `build.py` schreibt `v<VERSION> · <Build-Datum>` dezent unter den Titel (ungebaut: „dev“). Aktuell v1.2.
- GitHub (privat): https://github.com/paraglider0815/karlshuette – ohne `dist/` und `backup/` (Foto-ZIP bleibt lokal)

## Backup
- `backup/2026-12-05_vor-geodaten.tar.gz` – Stand vor dem Geodaten-Umbau

## Live-Seite und eigener Server
- Öffentliche Live-Seite: https://paraglider0815.github.io/karlshuette/ (GitHub Pages aus `docs/index.html`, erzeugt mit `python3 build.py --pages`, ohne Foto-Diskette)
- Optional eigener Server mit passwortgeschütztem Foto-Download: `python3 build.py --server` → `dist/server/` (index.html, download.cgi, .htaccess, robots.txt); ZIP und `config.json` mit scrypt-Hash liegen außerhalb des Web-Verzeichnisses in `../../karlshuette-data/`. Zugangsdaten und Pfade stehen nur lokal in `DEPLOY.local.md` (nicht im Repo).

## v1.4 (14.12.2026)
- Adlerfarn in Herden an Wald-/Lichtungsrändern und Böschung, Sommer grün, Winter hellbraun
- Eiszapfen tropfen nur noch mit Schnee auf dem Dach; bei Frost frieren sie an (Ofen: ab ca. −1,5 °C, Sonne: ab ca. −5 °C); Ofen taut Dachschnee bei strengem Frost kaum
- Steuerbox eingeklappt bis auf Uhrzeit und Monat, Hover/Tippen klappt auf

## v1.5 (14.12.2026)
- Unterholz im 12,5-cm-Raster per Instancing (`src/undergrowth.js`), Standorte aus `world.plants`; Junge Bäume und Totholz bleiben im 25-cm-Gitter
- Vergleich vorher/nachher in `vergleich/` (lokal, gitignored): +16 % Dreiecke im Sommer, +13 % im Winter, Draw-Calls 51 → 99, Ladezeit gleich, 60 fps
- Debug: `__shot()` und `__rinfo()`

## v1.5.1 (14.12.2026)
- Waldkauz: die bisherigen Aufnahmen waren Warn- bzw. Kontaktrufe (klangen nachts wie Singvögel). Ersetzt durch Gesang XC86915 (Alexander Kurthy, CC BY-SA 4.0), Verstärkung 0,5 = Pegel des synthetischen Rufs
- Vogelrufe seltener: Singvögel ca. 1,6-fach, Specht/Meise/Kolkrabe ähnlich, Waldkauz alle 35–80 s statt 14–32 s, gelandete Vögel seltener

## v1.6 (15.12.2026)

Vögel und Wild im ganzen Wald, Tierlaute nach Entfernung, Kerze im Klo, Sonnenbogen, korrigierte Sonnenzeiten.

- Change `vogelstimmen-ortsgebunden`:
  - Vogel-Population `src/songbirds.js`: Reviere im ganzen Wald (12,7 ha). Im Sommer 78 Vögel, im Winter 35 plus ein Rabenpaar. Singwarten auf Baumspitzen (nahe Bäume: Spitze im Voxelgitter gesucht, Instanz-Bäume: Höhe der Variante × Skalierung). Strophen und Pausen nach Tageszeit, Warten-Wechsel im Flug, Modelle nur bis 70 m.
- Hörmodell `src/hearing.js` für alle Tierlaute: Lautstärke etwa 1/Abstand, Tiefpass, Hörweite je Art. Die Zufallsrufe in `audio.js` sind entfernt.
- Gemessen (Kamera an der Hütte):
  - Sommer, 5:30 Morgenchor: 12 hörbare Rufe in 30 s.
  - Sommer, 10 Uhr: 4 in 40 s.
  - Sommer, 10 Uhr, Kamera 90 m draußen: 3 leise von 64.
  - Winter, 11 Uhr: Rabenpaar im Überflug.
  - 60 fps.
- Change `wild-grosses-gebiet` (`src/forest.js`): Wild lebt ständig im ganzen Wald (±170 m): 3 Rehgruppen, 1 Rotwildrudel, 1 Fuchs, 2 Hasen, Wolf nachts im Durchzug. Lichtungsbesuche über Übergabe (`wildlife.managed`, `reserved`, `pull`, `onGone`, `edgeNear`). Geprüft:
  - Flucht mit Schrecklaut.
  - Besuch hin und zurück: zwei Rehe aus dem Wald auf der Lichtung, danach weiter im Wald.
  - Wolf heult, Fuchs bellt.
  - Mittags ruhen die Tiere; 60 fps.
- Change `klo-kerze`: Kerze statt Fensterlicht im Klo (`matCandle`, SpotLight nach oben, damit der Schnee unter dem Häuschen nicht beleuchtet wird). Klogänge in `updateKlo` (main.js); der Klopfad ist aus den zufälligen Spaziergängen in snowpack.js ausgenommen (`skipPath`). Geprüft: dunkel ohne Besuch; Fußweg 28 s, dann brennt die Kerze; 60 fps.
- Change `sonnenbogen`: Digitaluhr und Monat ersetzt durch einen SVG-Sonnenbogen (`sunArc` in main.js, `#sunarc` in index.html). Die Uhrzeit steht aufgeklappt in `#phase`. Geprüft eingeklappt und aufgeklappt, Winter und Sommer.
- Sonnenzeiten korrigiert (sky.js `NOON` je Jahreszeit): Die Zeitgleichung hatte das falsche Vorzeichen, und im Sommer fehlte die Sommerzeit. Jetzt Januar ↑ 8:10 / ↓ 17:01 MEZ, Juli ↑ 5:39 / ↓ 21:26 MESZ. Das Sommerfeuer brennt jetzt 20:30–00:30.
- Offen:
  - Wanderer (sollen später dieselbe Schicht nutzen).
  - Specht am Stamm im Bild noch nicht geprüft; die Fernbäume sind grob.

## v1.7 (16.12.2026)

Hüttenbewohner als durchsichtige Figuren (Holz holen und hacken, Lagerfeuer und Grillen, Klo, Schnee/Wasser, Sonnenbank, Wandern), Wild meidet sie, Türen öffnen sich, Licht in EG und Dachboden getrennt, Zeit halb so schnell. Changes archiviert als `2026-12-16-huettenbewohner` und `2026-12-16-tueren-licht` (neue Fähigkeit `residents`).

- Change `huettenbewohner` (`src/residents.js`): drei Bewohner als durchsichtige Figuren (Tiefen-Vorpass, nur im Beobachtermodus sichtbar). Tätigkeiten: Holz holen, Lagerfeuer anzünden und daran stehen, Klo (steuert jetzt die Kerze, `updateKlo` liest `residents.inKlo`), Wasser holen, Wandern auf dem Erdweg (Ausblenden 38–50 m von der Hütte). Fußspuren nur noch durch Bewohner (`snowpack.autoWalks = false`).
  - Wege in Echtzeit, Plan in Szenenstunden. Der Feuermacher bricht so früh auf, wie der Weg (ca. 40 m + Knien) bei aktuellem Tempo braucht (bei normal ca. 6 h vorher), und vorher bleibt einer daheim. Holz und Klo zusätzlich mit Mindestpausen in Echtzeit.
  - Geprüft im Browser: Holz tragen, Wasser, Klo nachts mit Kerze, Feuer Winter (Knien 15:48, Feuer 16:18, zweiter kommt dazu, beide gehen beim Herunterbrennen hinein) und Sommer, Wandern zu zweit hin und zurück, Zu-Fuß-Modus blendet aus, 29 Fußabdrücke auf 10 m; 59–60 fps, keine Fehler.
  - Erweitert: Grillen (Stock mit Wurst), Schnee im Topf (Winter, nimmt Schnee weg), Sonnenbank (Bank nach Sonnenrichtung, Sitzhöhe bis 0,8 m über Gelände), Holz hacken am Hackklotz (Geräusch `chop` in audio.js/hearing.js). Wild flieht vor Bewohnern (`wildlife.people`, `_src(x, z, cam, kind)`, `PEOPLE_SHY`), Großwild-Besuche gesperrt, solange jemand draußen ist. Zeit halb so schnell: Tag 960/360/100 s.
  - Bodenhöhe der Figuren: nur unter der Mitte und höchstens 0,8 m (sitzen) bzw. 0,45 m (gehen) über dem Gelände. Vorher kletterten sie Bild für Bild über Tisch, Bank und Wand aufs Dach.
  - Schopf: nur der rechte Türflügel ist offen; die Wege führen dort hinein.
  - Geprüft: Hacken (Axt trifft den Klotz), Bank am Westgiebel (Sitzhöhe), Schneetopf, drei Bewohner am Feuer auf getrennten Plätzen mit Grillstöcken, Reh flieht vor einem Bewohner aus 22 m, Wintertag 8–14 Uhr im Normaltempo ohne Eingriff (Klo, Holz, Bank, Feuer, Hacken), 58–59 fps, keine Fehler.
  - Bekannt: Bei normalem Tempo kommen Wanderer im Winter oft erst in der Dämmerung zurück. Hackgeräusch nicht angehört (Ton im Test nicht freigeschaltet).
- Change `tueren-licht`:
  - Türen als drehbare Teile (`doorPart`, `updateDoors`, `__doors` in main.js; `door` aus `buildHut`/`buildKlo`). Die Voxel werden nur zum Meshen aus dem Gitter gelöst; Kollision und Schnee sehen weiter eine geschlossene Tür. Bewohner öffnen beim Heraustreten (0,7 s warten) und beim Hineingehen; Geräusche `door`/`doorclose`.
  - Licht EG/OG getrennt: `lightPlan` (je Tag Schlafenszeit, Aufstehen, 0–2 Besuche oben; neu gewürfelt ab Mittag oder beim Zeitsprung), `state.glowOG`, `matGlassOG` für die Dachgitter-Fenster, Dachbodenlampe, Lichtkegel aus den oberen Giebelfenstern, `hatchDown`/`hatchUp` durch die Deckenluke.
  - Zwei Bewohner statt drei, Farben je Körperteil zu 60 % mit hellem Geisterton gemischt.
  - Geprüft: Hüttentür auf (innen) und wieder zu, Klotür auf (außen), Giebel nur-OG/nur-EG, Lichtfleck unter der Luke in der Innenansicht (Sommernacht, EG aus), farbige Figuren bei Tag; 58 fps, keine Fehler.

## v1.8 (16.12.2026)

Bewohner machen Geräusche, keine Synthese mehr für Rufe mit Aufnahme (Umschalter entfernt), Kamerafahrt als Regie zu Menschen und Tieren mit langsamen Schwenks. Change archiviert als `2026-12-16-geraeusche-kamera`. Als Nächstes geplant: Change `bewohner-alltag` (Schlafen, Kochen, Lesen, Hohlweg, Räumen, Schopftür, Holzstapel, Hocker am Feuer).

- Change `geraeusche-kamera`:
  - Bewohnergeräusche: `_snd` in residents.js. Schritte alle 0,7 m; main.js wählt `stepsnow`/`stepcrust`/`step`. Dazu `logs`, `scoop`, `sizzle`, `splash` (Synthese in audio.js, Hörweiten in hearing.js).
  - Synthesen mit Aufnahme und der Umschalter `#rec`/`?ton=` sind entfernt; der Bach läuft nur noch als Aufnahme.
  - Kamera-Regie (`director`, `subjects`, `lineFree`, `freeAngle`, `nextShot`, `directorUpdate` in main.js). Sichtprüfung gegen die Walker-Gitter, die nahen Bäume (alle Voxel) und Instanzstämme mit grober Krone. Grenzen (seit Change `zeit-kamera-langsamer`): Drehung 0,1 rad/s, Neigung 0,06 rad/s, Abstand 1 m/s, Fahrt 1,2 m/s (beim Folgen eines Motivs bis 2,5 m/s). Auf weiten Wegen fährt die Kamera höher und weiter weg. Anflug ohne Drehung.
  - Geprüft:
    - höchste Schwenkgeschwindigkeit 15,6 °/s (alte Kurvenfahrt rechnerisch 140 °/s);
    - Regie wählt Bewohner, Reh und Stationen;
    - Geräusch-Ereignisse `stepsnow` (Aufnahme), `step`, `logs`, `scoop`, `chop`, `sizzle`, `door`/`doorclose`;
    - 60 fps, keine Fehler.
  - Nicht angehört: Klang der neuen Geräusche.

## v2.2 (27.12.2026)

Fester Startblick (Fahrweg → Schopf und Hütte), keine automatische Kamera mehr; Kamerafahrt nur per Knopf oder `?tour`. Change archiviert als `2026-12-27-kamera-start-fest`.

### Einzelheiten
- Fester Startblick nach Screenshot des Nutzers (Orbit-Ziel 3/2,4/2,2, θ 1,355, φ 1,24, r 26).
- Kamerafahrt und Vogel-Einstieg standardmäßig aus; Knopf „Kamerafahrt“ oder `?tour` schaltet sie ein (`?notour` entfällt).
- Geprüft: Kamera steht nach 25 s noch, 60 fps, keine Fehler; `?tour` startet weiter mit dem Vogel.

## v2.1 (18.12.2026)

Bewohner-Alltag (Schlafen, Kochen, Lesen, Wandern, Holz, Schnee räumen, Unwetter), Innenansicht zweistufig, Vogel-Einstieg, kleinerer Bach mit vier Bachklängen. Change archiviert als `2026-12-18-bewohner-alltag`.

### Einzelheiten
- Innenleben: Plätze und Innenwege (`IN` in residents.js), Schlafen (fest: 0 Bett EG, 1 Matratze Dachboden), Kochen, Lesen, Strecken; Licht über `residents.lights()`.
- Innenansicht zweistufig: `hut.attic` eigenes Gitter/`atticGroup`; `state.inside` 0/1/2, `state.cut`/`cut2`; Station „Innen: Dachboden“; Regie zeigt Bewohner drinnen selten.
- Unwetter (`precip > 0.75`): nur Klo/Holz, Abbruch über `r.trail` zurück, Feuer aus (`residents.fireOff`) bzw. `state.fireDamp`.
- Feuer: Holz ablegen vor dem Anzünden, Hocker (`r.stool`), Vorlauf des Anzünders größer.
- Wanderungen zu zweit, 4 Routen (`HIKES`), Ausblenden 70–90 m.
- Wegplanung `flatterPath` (A*, 0,5 m, Korridor ±8 m, Chaikin-Glättung), gesperrt über `walker._solid`.
- Schopftür drehbar (`doors.set('shed')`, Kollision nach Zustand), Brennholzstapel `woodpile.take/add` (neu meshen); Hacken mit Rundholz vom Polter; Hackklotz draußen entfernt.
- Schnee: `snowpack.tread` (Hohlweg), `shovel/addAt/take/depthAt`; Schneehaufen am Eingang (Start mit Haufen), Freischaufeln, Räumen ab 1 m. Achtung: Die Schneedecke ist nur der Neuschnee auf dem fest gebauten Grundschnee.
- Natürlichere Bewegung (Tempo, Anlaufen, Blick voraus, Hüft-/Schulterschwung, Umschauen).
- Einstieg: Vogel in Großaufnahme auf dem Fahrweg (`openingStart`), dann „Hütte ganz“, danach Bewohner; sonst Ruhe 2–3 min und sicher ein Tier.
- Wild: Großwild nur fern, wenn Personen auf der Lichtung (24 m); Bewohner seltener draußen.
- Mondphase in der Kachel nur Symbol, Name in der Wetterzeile.
- Böschungsbach schmaler/flacher; Bachklang 4 Aufnahmen (`stream-wenig/mittel/viel`, `stream-1` = Schmelzwasser), Überblendung nach `hydro.level`/`hydro.melt` (nicht angehört).

## v2.0 (16.12.2026)

Mondphasen nach echtem Datum (Stand, Scheibe mit Lichtgrenze und Erdschein, Mondlicht und Sterne nach Phase, `?mond=`), Fahrweg endet vor der Hütte, talwärts schmaler Fußweg. Changes archiviert als `2026-12-16-mondphasen` und `2026-12-16-fahrweg-ende`. Bach-Kandidaten im Abspieler, Auswahl offen. Nächstes: `bewohner-alltag`.

## v1.9 (16.12.2026)

Bäume um die Hütte fein (12,5 cm) und abwechslungsreich, Zeit halb so schnell (Tag 1920/720/200 s), Kamera deutlich langsamer, Bach halb so laut. Changes archiviert als `2026-12-16-zeit-kamera-langsamer` und `2026-12-16-baeume-detail`. Offen (nur Dokumente): `bewohner-alltag`, `mondphasen`, `fahrweg-ende`.

### Einzelheiten
- Change `zeit-kamera-langsamer`: Tag 1920/720/200 s, Kamera deutlich langsamer (siehe Grenzen oben).
- Change `bewohner-alltag` (nur Dokument, noch nicht umgesetzt): Schlafen, Innenansicht zweistufig, Kochen, Lesen, Strecken, flachere Wege, Hocker am Feuer, Räumen, Hohlweg, Schopftür, Holzstapel, Unwetter, Schneehaufen am Eingang.
- Change `baeume-detail` umgesetzt (noch nicht veröffentlicht):
  - Die 66 nahen Bäume und 12 Randbirken/-buchen werden mit 12,5 cm dargestellt: je Baum ein eigenes Gitter (`buildFineTree` in world.js), eigenes Mesh mit konstantem `aBase`.
  - Im 25-cm-Baumgitter bleiben sie für Kollision, Schnee und Sichtprüfung. main.js nimmt ihre Voxel (`world.nearIdx`, plus aufliegender Schnee) beim Meshen kurz heraus.
  - Baumformen rechnen Maße unter 25 cm in Metern (`fineQ`). Fein dazu:
    - runde, sich verjüngende Stämme, Schuppenborke (Fichte), Längsrisse (Tanne);
    - Wurzelanläufe, Behang, hängende bzw. aufrechte Zapfen, ausgefranste Astspitzen;
    - Birke mit Querstreifen und dunkler Stammbasis, Buche mit hellen Flecken, eine Verzweigungsstufe mehr.
  - Abwechslung je Baum (`treeVar`): Schiefstand, einseitige Krone (meist zur Lichtung), Zwiesel, dürre Spitze, Astdichte, Helligkeit, flache Tannenspitze.
  - Instanzbäume (übriger Wald) unverändert.
  - Gemessen: Ladezeit 1,9 → 3,3 s (Desktop, Headless-Chrome), nahe Bäume 0,55 → 3,3 Mio. Dreiecke, 60 fps.
- Changes nur als Dokument: `mondphasen` (Frage: Phase nach echtem Datum oder Szenentagen), `fahrweg-ende` (Fragen zu Ende und Fußweg).
- Change `mondphasen` umgesetzt (noch nicht veröffentlicht):
  - Mondalter (`moonAgeAt`, Referenz-Neumond 6.1.2000) beim Öffnen; `state.moonAge` läuft mit `dt/dayLen` weiter.
  - Stand: Elongation hinter der Sonne, Deklination über die Ekliptik.
  - Scheibe mit Kugelnormale gegen `uSunDir`, Erdschein; Halo, Mondlicht (`lit^1.6`) und Sterne nach Phase.
  - Geprüft: Sichel/Halbmond/Voll/abnehmend richtig orientiert; Schlüssellicht 0 (Neumond) bis 1,25 (Vollmond).
- Bach-Kandidaten heruntergeladen nach `sounds/orig/bach/k1..k7` (lokal); Ausschnitte in `sounds/orig/bach/clips/`. Abspieler `tools/sound-preview.html` hat den Abschnitt „Bach-Kandidaten“ (Wahl je Wassermenge, gespeichert im Browser). Wartet auf die Auswahl.
- Change `fahrweg-ende` umgesetzt (noch nicht veröffentlicht): `splitAtHut` in world.js teilt den OSM-Weg grade5 bei x = −1,5 (vor der Tür). Der Ostteil bleibt Fahrweg, der Westteil wird Fußweg (`foot`, 1 m, grade path; Erde mit Wurzeln, ohne Pfützen und Reifenspuren). Geprüft an der Hütte im Winter und Sommer.
