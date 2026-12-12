# wildlife Specification

## Purpose
Wildtiere und Vögel, selten und nie mehrere gleichzeitig.

## Requirements

### Requirement: Seltenheit
Tiere SHALL selten erscheinen, mit mehreren Minuten Pause; verschiedene Arten MUST NOT gleichzeitig auftreten; Rehe kommen meist einzeln (selten 2–3).

#### Scenario: Langer Lauf
- **WHEN** die Szene lange läuft
- **THEN** erscheint immer höchstens eine Tiergruppe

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
