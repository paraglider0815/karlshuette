DISCLAIMER: This is the result of agentic coding (claude)


# Karlshütte – Voxel-Szene

Animierte 3D-Voxel-Szene der **Karlshütte**, einer Forsthütte im Holzwald bei Bad Rippoldsau-Schapbach im Schwarzwald, für den Browser.
Hütte, Nebengebäude und Umgebung sind nach eigenen Fotos (2024–2026), OpenStreetMap und einem echten Höhenmodell nachgebaut.
Dazu kommen Tag-/Nacht-Zyklus mit echtem Sonnenstand, Wetter mit Wind und Schnee, eine Klangkulisse und eine zuschaltbare Kamerafahrt über alle Highlights. Die Szene startet mit festem Blick vom Fahrweg auf Holzschopf und Hütte; die Kamera bewegt sich nur auf Eingabe.

**Live:** https://paraglider0815.github.io/karlshuette/

![Karlshütte im Winter, Nachmittag](docs/img/01-winter-nachmittag.jpg)

| | |
|---|---|
| ![Abends mit Lagerfeuer](docs/img/02-nacht-feuer.jpg) | ![Sommer von oben](docs/img/03-sommer-luftbild.jpg) |
| Abends: Fensterlicht, Laterne, Lagerfeuer | Sommer von oben: Lichtung, Erdweg, Holzschopf, Bächlein an der Böschung |
| ![Innenraum mittags](docs/img/04-innenraum.jpg) | ![Innenraum abends](docs/img/05-innenraum-abend.jpg) |
| Innenraum mit abgenommenem Dach | … und abends mit Tischlampe und Herdfeuer |
| ![Sturm mit Schneedecke](docs/img/06-sturm-schneedecke.jpg) | ![Gewitter im Sommer](docs/img/07-gewitter.jpg) |
| Sturm: Schneetreiben, wachsende Schneedecke | Gewitter: Regen, nasse Flächen, Blitze |
| ![Dach mit PV-Modulen](docs/img/09-dach-pv.jpg) | |
| Rückseite: zwei PV-Module am Kaminende, Böschung mit Bächlein | |

## Was die Szene zeigt

- **Hütte** (Voxel 12,5 cm): Blockbohlen, Ziegeldach mit Schneefang, Edelstahlkamin, zwei PV-Module, Fenster mit roten Tupfen-Vorhängen, ForstBW-Schild, Bänke, Regentonnen, Eiszapfen.
- **Innenraum**: Essecke mit Eckbank und Tisch, Bett, Kommode, Garderobe, Geschirrregal, Küche mit Holzherd, Ofenrohr, Wäscheständer und steiler Treppe zum Dachboden mit Matratzen. Den Innenraum zeigt der Knopf „Innenraum“ (Taste `i`), dann wird das Dach abgenommen.
- **Holzschopf und Klohäuschen** mit Innenraum: Brennholz, Hackklotz, Werkzeug bzw. Sitzbank, Rundholz mit Klopapier, Laterne.
- **Umgebung nach Geodaten**:
  - Gelände aus dem EU-DEM (25 m), die Hütte auf einem kleinen Plateau.
  - Wege und Bäche aus OpenStreetMap, dazu Holzpolter, Brennholzstapel an der Wegkreuzung und eine Feuerstelle aus Buntsandstein.
  - Fichtenwald mit 6 000 Bäumen in drei Detailstufen je nach Entfernung zur Kamera, bis 720 m Horizont; um die Detailwelt ein Ring mit 50-cm-Voxeln.
- **Tag und Nacht**:
  - Echter Sonnen- und Mondstand für 48,44° N, Sterne um den Himmelspol, Wolken.
  - Abends gehen die Lichter in der Hütte an, aus dem Kamin steigt Rauch, im Sommer fliegen Glühwürmchen.
  - Das Lagerfeuer wird angezündet (erst klein und qualmend), lodert, brennt herunter und glimmt als Glut nach. Rauch und Licht folgen der Phase, ringsum taut der Schnee.
- **Wetter** (Auto oder manuell):
  - **Wetterlagen**: klar, bewölkt, Schnee bzw. Regen, Nebel, Sturm, Gewitter, Tauwetter, Inversion.
  - **Inversion**: Unten im Tal liegt ein Nebelmeer, aus dem die Höhenzüge ragen. An der Hütte scheint die Sonne, die Luft ist klar und milder als sonst bei klarem Himmel. Im Sommer gibt es das nur als Talnebel am Morgen.
  - **Raureif**: Bei Nebel und Frost wachsen Eisnadeln an Bäumen, Wänden und Kanten, vor allem auf der Windseite; in klaren Frostnächten etwas Reif. Sonne, Tauwetter und Wind lassen ihn fallen, Wind als stäubenden Eisstaub.
  - **Mondphasen** nach dem echten Datum beim Öffnen, danach laufen sie mit den Szenentagen weiter. Sichel, Halbmond und Vollmond stehen am richtigen Ort am Himmel, mit Erdschein auf der dunklen Seite. Bei Neumond ist die Nacht dunkel und die Sterne treten hervor. Die Statuszeile zeigt die Phase; `?mond=0..29.5` setzt das Mondalter in Tagen.
  - **Wind** aus WSW mit Böen. Er biegt die Bäume und treibt Flocken, Regen, Rauch, Feuer und Wolken.
  - **Schneedecke mit echter Höhe**: Sie wächst in Szenenzeit, im Zeitraffer bringt eine Nacht sichtbar Schnee.
  - **Verwehungen** im Windschatten, Abtrag an windexponierten Stellen, Tauen bei Sonne.
  - **Schnee altert**:
    - Neuschnee setzt sich in ein bis drei Tagen um etwa die Hälfte, bei milder Luft schneller.
    - Nach Tauen oder Regen und anschließendem Frost entsteht Harsch. Er glänzt und glitzert in der Sonne, knirscht beim Gehen härter und trägt: Man sinkt kaum ein, Fuchs, Hase und Wolf laufen obenauf, Reh und Rotwild brechen ein.
    - Altschnee wird grau, unter den Bäumen mit Nadeln und Rindenstücken. Neuschnee deckt alles wieder zu.
    - Die Statuszeile zeigt Pulver, gesetzt, Harsch, Nassschnee oder Altschnee.
  - **Fußspuren** der Hüttengäste, die wieder zuschneien.
  - Regen macht Flächen nass. Gewitter bringen Blitze und Donner.
  - **Temperatur und Tauwetter**: Über ca. +1 °C regnet es statt zu schneien, die Schneedecke taut.
  - **Bach mit Pegel**: Regen und Schmelzwasser lassen ihn anschwellen, er wird trüb und tritt über die Ufer; bei Frost friert er zu. Pfützen auf dem Erdweg füllen sich und frieren. Der Böschungsbach hinter der Hütte ist ein schmales Rinnsal. Man hört den Bach je nach Wassermenge mit einer anderen Aufnahme (wenig, mittel, viel, Schmelzwasser), sanft überblendet. Der zweispurige Erdweg von der Wegkreuzung endet vor der Hütte; talwärts am Klo vorbei geht ein schmaler Fußweg weiter (Erde mit Wurzeln, keine Spuren, keine Pfützen).
  - **Eiszapfen** an allen Traufen wachsen, tropfen, tauen und brechen ab.
  - **Dachlawinen**: Liegt viel Schnee auf dem Dach (bis knapp 1 m) und wird es warm, rutscht eine ganze Dachseite ab und bleibt als Wall unter der Traufe liegen.
  - **Schnee auf den Bäumen** wächst bei Schneefall und wird bei Wind schnell abgeschüttelt, mit stäubenden Schneewolken.
- **Wild**:
  - In der Dämmerung kommen Rehe und Rotwild (Hirsch mit Geweih oder Kahlwild) zum Äsen auf die Lichtung, dazu ein Feldhase.
  - Nachts schnürt ein Fuchs vorbei. Mäuse huschen über den Boden oder tauchen kurz aus dem Schnee auf.
  - Sehr selten trabt nachts ein Wolf über die Lichtung und heult.
  - Tagsüber landen ab und zu Gimpel oder Buchfinken, ein Eichhörnchen wechselt den Baum, und ein Mäusebussard kreist über der Lichtung.
  - Die Häufigkeit folgt dem Bestand im Nordschwarzwald (Rotwildgebiet, Wolfsterritorien Hornisgrinde/Enztal).
- **Jagd**: Treffen Räuber und Beute aufeinander, wird gejagt.
  - Der Wolf pirscht sich an Rotwild, Reh oder Hase heran und hetzt; selbst einen Fuchs jagt er davon.
  - Der Fuchs macht den Mäusesprung oder hetzt einen Hasen, der Haken schlägt.
  - Der Bussard stößt auf Mäuse herab.
  - Erfolg ist selten. Große Beute wird nur außer Sicht im Wald geschlagen, eine gefangene Maus wird davongetragen.
  - Kommt man zu nah, flüchten alle. Im Schnee bleiben Spuren.
- **Vegetation nach Fotos**: Mischwald aus Fichte, Weißtanne, Buche und Birke, Moos und Bartflechten an den Stämmen, junge Buchen mit rostbraunem Winterlaub, Heidelbeere, Rippenfarn, Brombeere, Weidenröschen, Gräser, Blumen, Lupinen, Totholz. Die Bäume um die Hütte sind fein gerastert (12,5 cm), jeder ein wenig anders: runde Stämme mit Borke und Wurzelanläufen, hängende Fichtenzweige, Zapfen, schiefe oder einseitige Kronen, Zwiesel, dürre Spitzen; der übrige Wald bleibt gröber. Das Unterholz ist ebenfalls feiner gerastert (12,5 cm) als der Boden: eigene Pflanzenmodelle, je Art mehrere Varianten, tausendfach per Instancing verteilt. Adlerfarn wächst in Herden an Wald- und Lichtungsrändern und an der Böschung: im Sommer grün und bis 1 m hoch, im Winter hellbraun und dürr, teils umgeknickt, aus dünnem Schnee ragend.
- **Klangkulisse** (Web Audio): Wind, Sturmheulen, Rauschen in den Bäumen, Bach, Regen, Donner, Lagerfeuer, Vögel je nach Jahreszeit und Tageszeit, Waldkauz, Wild, Schritte, Grillen. Der Ton passt sich Zoom und Blickrichtung an.
- **Vögel mit Revieren** (`src/songbirds.js`): Im ganzen Wald (rund 13 ha) leben Vögel in fester Dichte je Hektar, Singvögel bevorzugt an Waldrändern.
  - Sommer: Buchfink, Amsel, Rotkehlchen, Kohlmeise und Buntspecht.
  - Winter: Kohlmeise, Rotkehlchen, Buntspecht und ein Kolkrabenpaar im Überflug.
  - Ganzjährig: Waldkauz.

  Jeder Vogel sitzt auf einer Singwarte (Baumspitze, Specht am Stamm, Kauz in der Krone). Er singt in Strophenfolgen mit Pausen, mit Morgenchor, Abendgesang und Pausen bei Regen, und wechselt ab und zu fliegend den Baum. Modelle entstehen erst in Kameranähe.
- **Hüttenbewohner** (`src/residents.js`): Zwei Bewohner erscheinen beim Zuschauen als durchsichtige, schwach leuchtende Figuren; Jacke, Hose, Schuhe, Gesicht und Mütze sind leicht farbig angedeutet. Im Zu-Fuß-Modus sind sie unsichtbar, ihr Tun läuft aber weiter (Fußspuren, Kerze).
  - Sie holen Holz im Schopf und tragen es in die Hütte (im Winter zu den Heizzeiten).
  - **Alltag drinnen:** Nachts schlafen sie, die rote Jacke unten im Bett, die blaue oben auf der Matratze im Dachboden. Morgens und abends kocht einer am Herd (Glut und Rauch stärker), abends lesen beide auf der Eckbank. Zu sehen in der Innenansicht: Der Knopf „Innenraum“ nimmt erst das Dach ab (Dachboden sichtbar), beim zweiten Druck auch den Dachboden (Erdgeschoss). Die Regie zeigt sie drinnen nur selten.
  - Das Licht folgt ihnen: unten, solange jemand unten wach ist, oben beim Zubettgehen und Aufstehen.
  - Morgens recken und strecken sie sich manchmal beim ersten Hinausgehen.
  - Rechtzeitig vor dem Lagerfeuer bringt einer Holz zur Feuerstelle, legt es ab und zündet kniend an. Der andere kommt meist dazu und bringt einen Hocker aus der Hütte mit, auf dem er sitzt; danach tragen sie die Hocker wieder hinein.
  - Unwetter (sehr starker Schnee oder Regen): Sie gehen nur noch aufs Klo oder holen Holz, brechen alles andere ab und gehen hinein, Wanderer kehren um. Herrscht Unwetter zu Beginn des Lagerfeuers, bleibt es aus; kommt es später, brennt das Feuer schneller herunter.
  - Wege: Gibt es in der Nähe (±8 m) einen flacheren Weg als die geplante Linie, nehmen sie den. Sie gehen mit eigenem Tempo, laufen sanft an und aus, sind bergauf langsamer und runden Ecken.
  - Holzschopf: Tagsüber steht der rechte Flügel offen, abends schließt ihn einer, morgens öffnet er ihn wieder (im Zu-Fuß-Modus prallt man an der geschlossenen Tür ab). Holzholen macht den Stapel sichtbar kleiner; zum Hacken holen sie Rundholz vom Holzpolter, spalten es am Hackklotz im Schopf und schichten es auf.
  - Schnee: Zum Wasserschmelzen holen sie Schnee vom Haufen neben dem Eingang; fehlt er, schaufeln sie zuerst den Platz vor der Tür frei. Ab 1 m Schnee räumen sie die Wege zu Klo und Schopf, der Schnee landet seitlich als Wall. Wo sie oft gehen, wird der Schnee immer fester getreten (Hohlweg).
  - Man hört sie: Schritte im Schnee (Aufnahme), auf Harsch und Boden, Holzscheite, Hacken, Schneeschaufeln, Brutzeln am Feuer, Wasserschöpfen, Türen.
  - Am Feuer halten einige einen Stock mit Wurst in die Flammen.
  - Sie hacken am Hackklotz im Schopf Holz (man hört die Schläge) und tragen es hinein.
  - Bei Sonne sitzen sie auf der Bank, die zur Sonne schaut (Westgiebel morgens, Ostgiebel abends).
  - Sie gehen aufs Klo und holen morgens Wasser am Bächlein. Wanderungen machen sie immer zu zweit: talwärts auf dem Fußweg am Klo vorbei oder bergwärts am Schopf vorbei zur Wegkreuzung und dort geradeaus, links oder rechts. Erst etwa 70–90 m von der Hütte verschwinden sie im Wald; die Regie begleitet sie.
  - Wild flieht vor ihnen früher als vor der Kamera (Reh ab etwa 25 m). Großwild kommt nicht auf die Lichtung, solange jemand dort ist (Klogänge am Rand und Wanderer weit weg zählen nicht). Sie sind eher selten draußen, damit man auch Tiere sieht.
  - **Einstieg (nur mit Kamerafahrt, Knopf oder `?tour`):** Die Szene beginnt mit der Großaufnahme eines Vogels auf dem Fahrweg vor der Hütte, dann zoomt die Kamera heraus, bis die ganze Hütte zu sehen ist. Erst danach erscheinen Bewohner (ohne Kamerafahrt erst nach 2–3 Minuten; `?bewohner=sofort` zum Testen).
  - Die Wege laufen in echter Zeit (1,25 m/s). Bei normalem Tempo vergehen dabei mehrere Szenenstunden; der Feuermacher geht deshalb früh genug los.
  - Sie öffnen die Hüttentür (geht nach innen auf) und die Klotür (nach außen) beim Hinaus- und Hineingehen, danach fallen sie hörbar zu. Im Zu-Fuß-Modus bleiben die Türen zu.
  - Konsole: `__res.status()`, `__res.job('holz' | 'hacken' | 'feuer' | 'amfeuer' | 'grillen' | 'klo' | 'wasser' | 'schnee' | 'bank' | 'wandern' | 'wandern:talwärts|geradeaus|links|rechts' | 'räumen' | 'schopfauf' | 'schopfzu')`, `__woodpile.left()`.
- **Licht in Erdgeschoss und Dachboden getrennt** (`residents.lights()`): Im Dunkeln folgen EG- und Dachbodenlicht den Bewohnern (wach unten bzw. oben, Zubettgehen, Aufstehen). Oben leuchten die kleinen Giebelfenster, durch die Deckenluke fällt Licht auf Treppe und Dielen bzw. nach oben in den Dachboden. Konsole: `__lights()`.
- **Kerze im Klohäuschen**: Die Klogänge macht ein Bewohner, nachts seltener. Im Winter führt die Fußspur hin und zurück.
  - Ist es dunkel, brennt die Kerze in der Laterne, solange er drin ist, und geht danach wieder aus.
  - Der Schein ist warm, schwach und flackernd. Ein Lichtkegel nach oben erhellt die Innenwände, das Fenster zeigt nur einen schwachen Abglanz.
  - Konsole: `__klo` (`__klo.go()` schickt jemanden los).
- **Wild im ganzen Wald** (`src/forest.js`): Im Wald (±170 m) leben ständig drei Rehgruppen, ein Rotwildrudel, ein Fuchs und zwei Feldhasen. Nachts zieht ab und zu ein Wolf durch.
  - Jedes Tier hat ein Streifgebiet und einen Tagesablauf: ruhen, umherziehen, äsen.
  - Kommt die Kamera zu nah, flüchtet es. Reh und Rotwild schrecken dabei.
  - Es gibt Laute von sich: Die Füchsin bellt in Winternächten, der Wolf heult.
  - Für einen Lichtungsbesuch läuft ein Tier an den Waldrand und wird dort an `src/wildlife.js` übergeben. Danach zieht es im Wald weiter. Räuber kommen nur zur Beute, wenn einer in der Nähe unterwegs ist.
  - Modelle gibt es nur bis etwa 90 m um die Kamera.
- **Tierlaute nach Entfernung** (`src/hearing.js`): Jeder Tierlaut erklingt am Ort des Tiers, mit Panorama nach Blickrichtung.
  - Er wird leiser (etwa 1/Abstand) und dumpfer (Tiefpass), je weiter das Tier weg ist.
  - Jenseits der Hörweite der Art ist er stumm, zum Beispiel Maus 15 m, Meise 60 m, Kauz 200 m, Wolf 1 km.
  - **Echte Aufnahmen**: Die meisten Tierrufe, der Bach (als nahtlose Schleife) und die Schritte im Schnee sind kurze Ausschnitte frei lizenzierter Aufnahmen von Wikimedia Commons (zusammen etwa 0,7 MB, in die Einzeldatei eingebettet). Wofür es eine Aufnahme gibt, gibt es keine Synthese mehr. Synthetisch sind nur Wind, Regen, Donner, Feuer, Rotkehlchen, Reh, Rotwild, Maus, Eis und die Geräusche der Bewohner (Holz, Hacken, Schaufeln, Brutzeln, Türen).
- **Kamera**:
  - Zu Fuß durch die Welt, Steuerung wie in Minecraft.
  - Anflug aus 90 m beim Laden.
  - Kamerafahrt als Regie (standardmäßig aus): Ist ein Bewohner oder ein Tier zu sehen, fährt die Kamera dorthin, umkreist es langsam und folgt ihm. Sonst fährt sie die 16 Stationen an: Türseite, Holzschopf (auch innen), Holzpolter, Wegkreuzung, Dach mit PV, Böschung, Feuerstelle, Klo (auch innen), drei Innenansichten, Überblick. Sie schwenkt und fährt langsam (höchstens etwa 6 °/s und 1,2 m/s) und wählt einen Blickwinkel mit freier Sicht. Konsole: `__director.log`.
- **Foto-Diskette** (nur auf einem eigenen Server, und nur wenn dort ein Fotos-ZIP liegt): Download der Fotos vom Hüttenaufenthalt Ende 2026, passwortgeschützt (Python-CGI, scrypt-Hash, kein PHP). Die Fotos liegen nicht im Repo, lokal und auf GitHub Pages gibt es keine Diskette.
- Die **Versionsnummer** (Datei `VERSION`, dazu das Build-Datum) steht klein unter dem Titel.

## Bedienung

| Aktion | Maus / Taste |
|---|---|
| drehen | ziehen |
| verschieben | Rechtsklick ziehen oder Shift + ziehen |
| zoomen | Mausrad / Pinch |
| Pause | Leertaste |
| Innenraum | Knopf „Innenraum“ oder `i` |
| Mittag / Nacht | `t` / `n` |
| Zu Fuß an/aus | Knopf „Zu Fuß“ oder `F` |

**Zu Fuß** (Steuerung wie Minecraft): Nach einem Anflug über die Lichtung steht man vor der Hütte. Klick ins Bild fängt die Maus, `W A S D` laufen, Maus umsehen, `Leertaste` springen, `Shift` schleichen, `Strg` oder zweimal `W` sprinten, `Esc` gibt die Maus frei, `L` schaltet die Stirnlampe (nachts automatisch an). Im Schnee bleiben Fußspuren. Auf Tablet und Smartphone: links ein Joystick zum Laufen (ganz nach vorn = sprinten), rechts wischen zum Umsehen, Knöpfe zum Springen und Schleichen, 🔦 für die Stirnlampe, ✕ zum Beenden.

Im Panel unten links: Eingeklappt zeigt es nur den **Sonnenbogen**, also die Sonnenhöhe über den Tag mit Horizont, die Sonne zur aktuellen Zeit sowie Auf- und Untergangszeit. Maus darüber oder Tippen auf den Bogen klappt es auf. Aufgeklappt gibt es: Uhrzeit mit Tageszeit, Zeitregler, Tempo (ein Tag dauert 1920, 720 oder 200 s), Wetter, Winter/Sommer, Kamerafahrt, Innenraum, Ton.

**URL-Parameter** zum Testen und für Screenshots:
`t=19.5` (Uhrzeit), `season=summer`, `weather=sturm|nieder|nebel|klar|wolkig|gewitter|tau|inversion`, `pause`, `tour` (Kamerafahrt an), `nointro`, `mute`, `view=theta,phi,radius`, `target=x,y,z`, `inside`, `hideui`, `wild=reh,hirsch,hase,maus,fuchs,wolf,vogel,eichhorn,bussard`, `walk`.
Zum Debuggen gibt es in der Konsole `__state`, `__orbit`, `__weather`, `__snow` (Schneehöhen), `__hydro`, `__ice`, `__wild` (`.encounter('wolf','reh')`, `.tame = true`), `__tour`, `__sound.debug()`, `__fps`, `__birdStatus()` (Vögel: Rufe gesamt/hörbar, nächste Vögel mit Abstand), `__forestStatus()` (Wild im Wald), `__rinfo()` (Dreiecke, Draw-Calls) und `await __shot()` (Bild in voller Auflösung als PNG-Data-URL, für Vorher-nachher-Vergleiche).

## Starten und bauen

```sh
python3 -m http.server 8777 --bind 127.0.0.1   # Entwicklung: http://127.0.0.1:8777/
python3 build.py                               # Einzeldatei dist/karlshuette.html (offline, Doppelklick)
python3 build.py --pages                       # docs/index.html für GitHub Pages (ohne Foto-Diskette)
python3 build.py --server                      # dist/server/ für einen eigenen Server (mit Passwort-Download)
```

Keine Abhängigkeiten außer three.js r170, das in `vendor/` liegt. Die Module laden über eine Import-Map; `build.py` bettet sie als `data:`-URLs in eine einzige HTML-Datei ein.

Geodaten neu erzeugen:

```sh
python3 tools/fetch_dem.py       # EU-DEM 25 m über OpenTopoData -> geo/dem.json
python3 tools/make_geodata.py    # geo/osm.xml + geo/dem.json   -> src/geodata.js
```

Fotos für die Diskette exportieren (aus der macOS-Fotos-Mediathek, nur lesend): `python3 export_photos.py`

## Aufbau

```mermaid
flowchart LR
  subgraph Daten
    OSM[geo/osm.xml<br/>OpenStreetMap] --> MG[tools/make_geodata.py]
    DEM[geo/dem.json<br/>EU-DEM 25 m] --> MG
    MG --> GD[src/geodata.js]
  end
  GD --> GEO[src/geo.js<br/>Drehung, Höhen, Linien-Index]
  GEO --> WORLD[src/world.js<br/>Gelände, Wege, Bäche, Wald, Horizont]
  VOX[src/voxel.js<br/>Gitter, Mesher, Himmelssicht] --> HUT[src/hut.js<br/>Hütte + Innenraum]
  VOX --> OUT[src/outbuildings.js<br/>Schopf, Klo]
  VOX --> WORLD
  WX[src/weather.js<br/>Wetter, Wind, Raureif, Shader-Baustein] --> MAIN
  FOG[src/fogsea.js<br/>Nebelmeer] --> MAIN
  SNOW[src/snowpack.js<br/>Schneedecke, Verwehungen, Spuren] --> MAIN
  H2O[src/water.js<br/>Bachpegel, Pfützen] --> MAIN
  ICE[src/icicles.js<br/>Eiszapfen] --> MAIN
  WILD[src/wildlife.js<br/>Wild, Vögel, Jagd] --> MAIN
  BIRDS[src/songbirds.js<br/>Vogel-Reviere] --> MAIN
  HEAR[src/hearing.js<br/>Hörweite] --> MAIN
  FOREST[src/forest.js<br/>Wild im Wald] --> WILD
  RES[src/residents.js<br/>Bewohner] --> MAIN
  SKY[src/sky.js<br/>Sonne, Mond, Sterne, Wolken] --> MAIN
  FX[src/fx.js<br/>Rauch, Feuer, Flocken, Regen] --> MAIN
  AUD[src/audio.js<br/>Klangkulisse] --> MAIN
  HUT --> MAIN[src/main.js<br/>Renderer, Kamera, Licht, UI]
  OUT --> MAIN
  WORLD --> MAIN
  MAIN --> B[build.py] --> DIST[dist/karlshuette.html]
```

| Datei | Inhalt |
|---|---|
| `src/voxel.js` | Voxelgitter, Farb- und Rauschfunktionen, Mesher mit Face-Culling, Vertex-AO und Himmelssicht je Oberseite, `snowPass` |
| `src/hut.js` | Hütte im 12,5-cm-Raster mit Innenraum; Dach, Decke und Dachboden als eigenes, ausblendbares Gitter |
| `src/outbuildings.js` | Holzschopf und Klohäuschen mit Innenraum |
| `src/world.js` | Detailwelt (25 cm), Ring (50 cm), Fernbereich (1 m), Horizont (6 m), Bäume, Wege, Bäche, Lichtung |
| `src/geo.js`, `src/geodata.js` | Umrechnung real → Szene (die Türseite zeigt nach NNO), Höhenabfrage, OSM-Daten |
| `src/weather.js` | Wetterlagen, Wind und Böen, Nässe, Raureif, Blitze; Shader-Baustein für Schnee, Nässe, Raureif und Baumbiegung |
| `src/fogsea.js` | Nebelmeer im Tal bei Inversion, mit weichem Ufer an den Hängen (Gelände aus EU-DEM) |
| `src/snowpack.js` | Schneehöhe je 25-cm-Feld mit Setzung, Harsch und Verschmutzung; die Darstellung berechnet der Vertex-Shader aus Höhentexturen |
| `src/sky.js` | Himmels-Shader, Sonne, Mond, Sterne, Wolken, bedeckter Himmel, Blitzlicht |
| `src/fx.js` | Kaminrauch, Lagerfeuer, Schneeflocken, Schneefegen, Regen, Schnee von Ästen, Glühwürmchen |
| `src/water.js` | Bachpegel, Eis und Pfützen aus Regen und Schmelzwasser |
| `src/icicles.js` | Eiszapfen an den Traufen: Wachstum, Tropfen, Abbrechen |
| `src/undergrowth.js` | Unterholz im 12,5-cm-Raster: Modelle je Art und Jahreszeit (Adlerfarn, Rippenfarn, Brombeere, Weidenröschen, Heidelbeere, Gras, Blumen, Lupinen); Standorte aus `world.plants` |
| `src/wildlife.js` | Reh, Rotwild, Feldhase, Maus, Fuchs, Wolf, Gimpel/Buchfinken, Eichhörnchen, Bussard: Voxelmodelle, Gangarten, Verhalten, Häufigkeit, Jagd, Spuren |
| `openspec/specs/` | Anforderungen als OpenSpec-Spezifikationen (`openspec list --specs`) |
| `src/walk.js` | Zu-Fuß-Modus: Anflug, Steuerung wie Minecraft, Kollision mit den Voxelgittern |
| `src/songbirds.js` | Vogel-Population mit Revieren, Singwarten und Gesang nach Tageszeit |
| `src/forest.js` | Wild im ganzen Wald: Streifgebiete, Tagesablauf, Flucht, Laute, Übergabe an die Lichtung |
| `src/residents.js` | Hüttenbewohner als durchsichtige Figuren: Holz holen und hacken, Lagerfeuer und Grillen, Klo, Wasser/Schnee, Sonnenbank, Wandern |
| `src/hearing.js` | Hörmodell für Tierlaute: Lautstärke, Tiefpass und Hörweite nach Entfernung |
| `src/audio.js` | Klangkulisse mit Web Audio: prozedural, dazu echte Aufnahmen (Rufe, Bachschleife, Einzelschritte) |
| `src/clips.js`, `sounds/` | Tonausschnitte und Quellenangaben, erzeugt mit `tools/make_sounds.py` aus `sounds/sources.json` |
| `tools/sound-preview.html` | Abspieler zum Vergleichen: Aufnahme und Original je Ruf (die Synthese dieser Rufe ist entfernt) |
| `src/main.js` | Renderer, Licht, Kamera (Orbit, Anflug, Kamerafahrt), Hüttenleben, UI |
| `server/` | `download.cgi`, `.htaccess`, `robots.txt` für den passwortgeschützten Foto-Download |

## Quellen

- Kartendaten: © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende (ODbL)
- Höhen: EU-DEM v1.1 (Copernicus Land Monitoring Service) über [OpenTopoData](https://www.opentopodata.org/)
- Satellitenbild (nur zur Orientierung, nicht eingebettet): Google Maps
- Fotos: eigene Aufnahmen 2024–2026 als Vorlage, nicht in der Szene eingebettet
- [three.js](https://threejs.org/) r170 (MIT)
- Tonaufnahmen: Wikimedia Commons, gekürzt, gefiltert, Lautstärke angeglichen und mono. Die Ausschnitte stehen unter derselben Lizenz wie das Original (siehe auch [`sounds/CREDITS.md`](sounds/CREDITS.md) und den Link „Tonquellen“ in der Szene):

| Klang | Original | Urheber | Lizenz |
|---|---|---|---|
| Waldkauz (Gesang) | [Strix aluco - Tawny Owl XC86915.mp3](https://commons.wikimedia.org/wiki/File:Strix_aluco_-_Tawny_Owl_XC86915.mp3) | Alexander Kurthy | CC BY-SA 4.0 |
| Kohlmeise | [Parus major - Great Tit XC541197.mp3](https://commons.wikimedia.org/wiki/File:Parus_major_-_Great_Tit_XC541197.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Buchfink | [Fringilla coelebs - Common Chaffinch XC582029.mp3](https://commons.wikimedia.org/wiki/File:Fringilla_coelebs_-_Common_Chaffinch_XC582029.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Buchfink | [Fringilla coelebs - Common Chaffinch XC108344.mp3](https://commons.wikimedia.org/wiki/File:Fringilla_coelebs_-_Common_Chaffinch_XC108344.mp3) | Alexander Kurthy | CC BY-SA 4.0 |
| Amsel | [Turdus merula - Common Blackbird XC573899.mp3](https://commons.wikimedia.org/wiki/File:Turdus_merula_-_Common_Blackbird_XC573899.mp3) | Lorenzo | CC BY-SA 4.0 |
| Amsel | [Turdus merula - Common Blackbird XC466535.mp3](https://commons.wikimedia.org/wiki/File:Turdus_merula_-_Common_Blackbird_XC466535.mp3) | Marie-Lan Taÿ Pamart | CC BY-SA 4.0 |
| Kolkrabe | [Corvus corax - Northern Raven XC101590.mp3](https://commons.wikimedia.org/wiki/File:Corvus_corax_-_Northern_Raven_XC101590.mp3) | Jonathon Jongsma | CC BY-SA 3.0 |
| Kolkrabe | [Yellowstone sound library - Common Raven - 001.mp3](https://commons.wikimedia.org/wiki/File:Yellowstone_sound_library_-_Common_Raven_-_001.mp3) | NPS/David Restivo | Public domain |
| Buntspecht | [Dendrocopos major - Great Spotted Woodpecker XC542957.mp3](https://commons.wikimedia.org/wiki/File:Dendrocopos_major_-_Great_Spotted_Woodpecker_XC542957.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Buntspecht | [Dendrocopos major - Buntspecht - Karausche.wav](https://commons.wikimedia.org/wiki/File:Dendrocopos_major_-_Buntspecht_-_Karausche.wav) | MVmath20 | CC BY-SA 4.0 |
| Gimpel | [Pyrrhula pyrrhula - Eurasian Bullfinch XC539302.mp3](https://commons.wikimedia.org/wiki/File:Pyrrhula_pyrrhula_-_Eurasian_Bullfinch_XC539302.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Gimpel | [Pyrrhula pyrrhula - Eurasian Bullfinch XC543712.mp3](https://commons.wikimedia.org/wiki/File:Pyrrhula_pyrrhula_-_Eurasian_Bullfinch_XC543712.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Mäusebussard | [Buteo buteo - Common Buzzard XC538277.mp3](https://commons.wikimedia.org/wiki/File:Buteo_buteo_-_Common_Buzzard_XC538277.mp3) | Benoît Van Hecke | CC BY-SA 4.0 |
| Fuchs (Füchsin) | [FuchsSchreit.mp3](https://commons.wikimedia.org/wiki/File:FuchsSchreit.mp3) | Livlandfahrer | CC BY-SA 4.0 |
| Wolf | [11wolf.wav](https://commons.wikimedia.org/wiki/File:11wolf.wav) | Data Clock | CC BY 4.0 |
| Bach | [2024-07-26 Molln (Oberösterreich) Bachlauf plätschert (Krumme Steyerling bei Piesslingerstraße).wav](https://commons.wikimedia.org/wiki/File:2024-07-26_Molln_%28Ober%C3%B6sterreich%29_Bachlauf_pl%C3%A4tschert_%28Krumme_Steyerling_bei_Piesslingerstra%C3%9Fe%29.wav) | DrTrumpet | CC0 |
| Schritte im Schnee | [Walking through snow.mp3](https://commons.wikimedia.org/wiki/File:Walking_through_snow.mp3) | Lukas Beck | CC BY 4.0 |


Mehr Details stehen in [`STATUS.md`](STATUS.md) (Stand, Deployment, offene Punkte) und [`PROMPT.md`](PROMPT.md) (vollständige Beschreibung zum Nachbauen).
