## Why
Die automatische Kamera (Vogel-Einstieg, Kamerafahrt nach 10 s Leerlauf) soll weg. Die Szene soll mit einem festen Blick starten, den der Nutzer per Screenshot vorgegeben hat: vom Fahrweg oberhalb des Holzschopfs auf die Hütte, Schopf links im Vordergrund.

## What Changes
- Startblick fest: Ziel (3; 2,4; 2,2), Drehung 1,355, Neigung 1,24, Abstand 26 m (Orbit-Kamera).
- Keine Kamerafahrt mehr von selbst: `state.tour` ist aus. Der Knopf „Kamerafahrt“ bleibt und schaltet sie bei Bedarf ein (`?tour` ebenso).
- Kein Vogel-Einstieg beim Laden (nur noch mit `?tour`). Bewohner erscheinen wie bisher ohne Kamerafahrt nach 2–3 Minuten, ein Tier in den ersten 25–70 s.

## Abgleich mit den bestehenden Anforderungen
| Anforderung | Bezug | Lösung |
|---|---|---|
| camera-ui · „Orbit-Kamera und Anflug“ | Kein Anflug mehr, fester Startblick | MODIFIED |
| camera-ui · „Kamerafahrt“ | Startet nicht mehr von selbst | MODIFIED: nur nach Einschalten |
| camera-ui · „URL-Parameter“ | `notour` wirkungslos, neu `tour` | MODIFIED |
