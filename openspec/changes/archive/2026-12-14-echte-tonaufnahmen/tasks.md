## 1. Aufnahmen
- [x] 1.1 Passende Aufnahmen auf Wikimedia Commons auswählen (Lizenz prüfen), Freigabe zum Herunterladen einholen
- [x] 1.2 `tools/make_sounds.py`: lauteste Abschnitte finden, filtern, normalisieren, ein-/ausblenden, MP3 mono
- [x] 1.3 Spektrogramme prüfen (Ruf enthalten, kein Störgeräusch dominiert)

## 2. Wiedergabe
- [x] 2.1 `src/clips.js` und Laden/Dekodieren in `Soundscape`
- [x] 2.2 Ruf mit Aufnahme abspielen, sonst synthetisch; Umschalter und URL-Parameter
- [x] 2.3 `build.py`: Ausschnitte in die Einzeldatei einbetten

## 3. Doku
- [x] 3.1 `sounds/CREDITS.md`, README-Quellen, Link im Panel
- [x] 3.2 Specs, STATUS

## 4. Auswahl und Dauerklänge
- [x] 4.1 Abspieler `tools/sound-preview.html` mit Vergleich Aufnahme/Original/synthetisch
- [x] 4.2 Auswahl übernommen (18 Ausschnitte); Rotkehlchen, Kohlmeise 2, Specht 2, Bussard 2, Wind, Regen, Donner bleiben synthetisch
- [x] 4.3 Bach als nahtlose Schleife (Überblendung Ende→Anfang), Pegel/Eis/Entfernung wie bisher; Schritte im Schnee als 8 Einzelschritte
- [x] 4.4 Aufnahmen standardmäßig an, Umschalter „🎙“
