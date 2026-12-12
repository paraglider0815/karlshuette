## MODIFIED Requirements

### Requirement: Seltenheit
Tiere SHALL selten erscheinen, mit mehreren Minuten Pause. Ihre Häufigkeit SHALL sich nach der Population im Nordschwarzwald richten (Maus > Reh > Fuchs > Rotwild > Feldhase ≫ Wolf). Verschiedene Arten MUST NOT gleichzeitig auftreten, außer bei einer Begegnung von Räuber und Beute. Rehe kommen meist einzeln (selten 2–3).

#### Scenario: Langer Lauf
- **WHEN** die Szene lange läuft
- **THEN** erscheint höchstens eine Tiergruppe, bei einer Jagdbegegnung höchstens Räuber und Beute

#### Scenario: Wolf
- **WHEN** die Szene viele Stunden läuft
- **THEN** erscheint ein Wolf deutlich seltener als jede andere Art und nur nachts oder in der Dämmerung

## ADDED Requirements

### Requirement: Maus, Feldhase, Rotwild und Wolf
Mäuse SHALL vor allem in Dämmerung und Nacht kurz über den Boden huschen, schnuppern und wieder abtauchen, im Winter aus dem Schnee. Ein Feldhase SHALL selten am Rand äsen, Männchen machen und bei Gefahr Haken schlagend flüchten. Rotwild SHALL als Hirsch mit Geweih, zwei Hirsche oder Kahlwildrudel in der Dämmerung äsen und mit Schrecken flüchten. Ein Wolf SHALL sehr selten nachts über die Lichtung traben, gelegentlich heulen und Menschen weiträumig meiden.

#### Scenario: Hirsch
- **WHEN** Rotwild mit Hirsch erscheint
- **THEN** trägt der Hirsch ein Geweih und das Tier ist deutlich größer als ein Reh

#### Scenario: Maus im Winter
- **WHEN** eine Maus im Schnee erscheint
- **THEN** steht sie auf der Schneeoberfläche und taucht wieder in den Schnee ab

### Requirement: Jagd
Treffen Räuber und Beute aufeinander und besteht eine Jagdbeziehung (Wolf: Rotwild, Reh, Hase, Fuchs; Fuchs: Hase, Maus; Bussard: Maus), SHALL der Räuber jagen und die Beute flüchten. Der Erfolg SHALL selten sein. Große Beute MUST NOT sichtbar geschlagen werden; ein Erfolg findet außer Sicht im Wald statt. Eine erbeutete Maus SHALL davongetragen werden. Ohne Erfolg gibt der Räuber auf und zieht ab.

#### Scenario: Wolf und Reh
- **WHEN** ein Wolf ein Reh auf der Lichtung bemerkt
- **THEN** schreckt das Reh, flüchtet in den Wald und der Wolf hetzt hinterher oder gibt auf

#### Scenario: Fuchs und Maus
- **WHEN** ein Fuchs eine Maus bemerkt
- **THEN** schleicht er sich an und macht den Mäusesprung; bei Erfolg trägt er die Maus im Fang

#### Scenario: Bussard und Maus
- **WHEN** ein kreisender Bussard tagsüber eine Maus auf offener Fläche sieht
- **THEN** stößt er herab und fängt sie oder sie taucht rechtzeitig ab

#### Scenario: Begegnung
- **WHEN** Beute auf der Lichtung ist
- **THEN** kann ein passender Räuber dazukommen
