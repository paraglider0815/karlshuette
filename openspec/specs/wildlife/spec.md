# wildlife Specification

## Purpose
Wildtiere und Vögel, selten und nie mehrere gleichzeitig.

## Requirements

### Requirement: Seltenheit
Tiere SHALL selten erscheinen, mit mehreren Minuten Pause. Ihre Häufigkeit SHALL sich nach der Population im Nordschwarzwald richten (Maus > Reh > Fuchs > Rotwild > Feldhase ≫ Wolf). Verschiedene Arten MUST NOT gleichzeitig auftreten, außer bei einer Begegnung von Räuber und Beute. Rehe kommen meist einzeln (selten 2–3).

#### Scenario: Langer Lauf
- **WHEN** die Szene lange läuft
- **THEN** erscheint höchstens eine Tiergruppe, bei einer Jagdbegegnung höchstens Räuber und Beute

#### Scenario: Wolf
- **WHEN** die Szene viele Stunden läuft
- **THEN** erscheint ein Wolf deutlich seltener als jede andere Art und nur nachts oder in der Dämmerung

### Requirement: Rehe und Fuchs
Rehe SHALL in der Dämmerung aus dem Wald kommen, äsen, sichern und abziehen; ein Fuchs SHALL nachts über die Lichtung schnüren, an der Feuerstelle schnuppern und im Schnee nach Mäusen springen. Bei Annäherung flüchten sie (Reh mit Schrecklaut).

#### Scenario: Annäherung
- **WHEN** die Kamera einem Reh zu nahe kommt
- **THEN** flüchtet es mit Schrecklaut

### Requirement: Vögel und Eichhörnchen
Tagsüber SHALL selten Gimpel (Winter) bzw. Buchfinken (Sommer) landen, hüpfen und picken und bei Annäherung in eine Baumkrone abfliegen; ein Eichhörnchen SHALL einen Stamm herab-, über den Boden hüpfen, Männchen machen und einen anderen Baum hinaufklettern; ein Mäusebussard SHALL hoch über der Lichtung kreisen und rufen, ohne zu flackern.

#### Scenario: Bussard
- **WHEN** ein Bussard kreist
- **THEN** flackert er nicht (kein Schattenwurf, ausreichend dicke Flügel)

### Requirement: Spuren
Tiere SHALL im Schnee Trittsiegel hinterlassen.

#### Scenario: Fuchs im Schnee
- **WHEN** der Fuchs über Schnee läuft
- **THEN** bleiben Spuren zurück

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
