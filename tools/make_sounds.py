#!/usr/bin/env python3
"""Erzeugt kurze Tonausschnitte (sounds/*.mp3) aus echten Aufnahmen.

  python3 tools/make_sounds.py <Ordner mit Originalen> [--spec <Ordner für Spektrogramme>]

Liest sounds/sources.json: je Ausschnitt { id, kind, file (Name des Originals), dur (s),
start (optional, s; sonst automatisch der lauteste Abschnitt), hp/lp (Filter, Hz), title, author, license, url,
loop (optional: ohne Blenden, die Wiedergabe überblendet Ende und Anfang zur Schleife),
split (optional: einzelne Ereignisse, z. B. Schritte, als Abschnitte "segs" [Start, Dauer] angeben) }.
Der lauteste Abschnitt wird über die Energie in 50-ms-Fenstern bestimmt (nur Python + ffmpeg).
Ausgabe: mono, 32 kHz, MP3 ~64 kbit/s, Hoch-/Tiefpass, Lautheit angeglichen, weich ein- und ausgeblendet.
Schreibt außerdem sounds/CREDITS.md und src/clips.js (Liste für die Wiedergabe).
"""
import array, json, math, pathlib, subprocess, sys

root = pathlib.Path(__file__).resolve().parent.parent
src_dir = pathlib.Path(sys.argv[1]).resolve()
spec_dir = pathlib.Path(sys.argv[sys.argv.index("--spec") + 1]).resolve() if "--spec" in sys.argv else None
out_dir = root / "sounds"
sources = json.loads((out_dir / "sources.json").read_text(encoding="utf-8"))

SR = 8000  # Analyse-Abtastrate


def pcm(path, hp, lp):
    """Mono-PCM (16 bit, 8 kHz) nach Filter, für die Energieanalyse."""
    af = f"highpass=f={hp},lowpass=f={min(lp, 3900)}"
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-af", af, "-f", "s16le", "-"],
                         check=True, capture_output=True).stdout
    a = array.array("h"); a.frombytes(raw[: len(raw) // 2 * 2]); return a


def loudest(path, dur, hp, lp):
    a = pcm(path, hp, lp)
    win = SR // 20
    e = [sum(x * x for x in a[i:i + win]) / win for i in range(0, len(a) - win, win)]
    n = max(1, int(dur * 20))
    if len(e) <= n: return 0.0
    # Abschnitt mit der höchsten Energie (gleitende Summe), Anfang leicht vor den ersten Ruf legen
    s = sum(e[:n]); best, bi = s, 0
    for i in range(1, len(e) - n):
        s += e[i + n - 1] - e[i - 1]
        if s > best: best, bi = s, i
    thr = max(e[bi:bi + n]) * 0.08
    first = next((i for i in range(bi, bi + n) if e[i] > thr), bi)
    return max(0.0, (first - 3) / 20)


def segments(path):
    """Einzelne Ereignisse (Schritte) im fertigen Ausschnitt: Energiespitzen mit Mindestabstand."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
                         check=True, capture_output=True).stdout
    a = array.array("h"); a.frombytes(raw[: len(raw) // 2 * 2])
    hop = SR // 100                                   # 10-ms-Fenster
    e = [math.sqrt(sum(x * x for x in a[i:i + hop]) / hop) for i in range(0, len(a) - hop, hop)]
    thr, gap, peaks = max(e) * 0.35, 35, []           # mindestens 0,35 s zwischen zwei Schritten
    for i in range(1, len(e) - 1):
        if e[i] >= thr and e[i] >= max(e[max(0, i - 8):i + 9]):
            if peaks and i - peaks[-1] < gap:
                if e[i] > e[peaks[-1]]: peaks[-1] = i
            else: peaks.append(i)
    total = len(e) / 100
    segs = []
    for k, p in enumerate(peaks):
        s0 = max(0.0, p / 100 - 0.06)
        end = min(total, s0 + 0.5, (peaks[k + 1] / 100 - 0.08) if k + 1 < len(peaks) else total)
        if end - s0 > 0.15: segs.append([round(s0, 3), round(end - s0, 3)])
    return segs


def main():
    clips, credits = {}, []
    for c in sources:
        path = src_dir / c["file"]
        hp, lp = c.get("hp", 300), c.get("lp", 12000)
        start = c.get("start")
        if start is None: start = loudest(path, c["dur"], hp, lp)
        dur, fade = c["dur"], min(0.25, c["dur"] * 0.1)
        out = out_dir / f'{c["id"]}.mp3'
        fades = "" if c.get("loop") else f"afade=t=in:d=0.04,afade=t=out:st={dur - fade:.2f}:d={fade:.2f},"
        af = f"highpass=f={hp},lowpass=f={lp},{fades}loudnorm=I={c.get('lufs', -20)}:TP=-2:LRA=11"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.2f}", "-t", f"{dur:.2f}", "-i", str(path),
                        "-ac", "1", "-ar", "32000", "-af", af, "-codec:a", "libmp3lame", "-b:a", "64k", str(out)], check=True)
        if spec_dir:
            spec_dir.mkdir(parents=True, exist_ok=True)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-lavfi", "showspectrumpic=s=640x240:legend=1:scale=log",
                            str(spec_dir / f'{c["id"]}.png')], check=True)
        entry = {"file": f'sounds/{c["id"]}.mp3', "gain": c.get("gain", 1)}
        if c.get("loop"): entry["loop"] = True
        if c.get("variant"): entry["variant"] = c["variant"]
        if c.get("split"): entry["segs"] = segments(out)
        clips.setdefault(c["kind"], []).append(entry)
        credits.append(c)
        print(f'{out.name}: ab {start:.1f} s, {dur} s, {out.stat().st_size / 1024:.0f} KB'
              + (f', {len(entry["segs"])} Abschnitte' if "segs" in entry else ""))

    # Quellenangaben
    lines = ["# Quellen der Tonaufnahmen", "",
             "Kurze, bearbeitete Ausschnitte (gekürzt, gefiltert, Lautstärke angeglichen, mono) aus Aufnahmen auf Wikimedia Commons.",
             "Die Ausschnitte stehen unter derselben Lizenz wie das jeweilige Original.", "",
             "| Ausschnitt | Art | Original | Urheber | Lizenz |", "|---|---|---|---|---|"]
    for c in credits:
        lines.append(f'| `{c["id"]}.mp3` | {c["title"]} | [{c["file"]}]({c["url"].replace("(", "%28").replace(")", "%29")}) | {c["author"]} | {c["license"]} |')
    (out_dir / "CREDITS.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    js = ("// Erzeugt von tools/make_sounds.py: echte Tonausschnitte je Ruf (Quellen: sounds/CREDITS.md)\n"
          "export const CLIPS = " + json.dumps(clips, ensure_ascii=False, indent=1) + ";\n"
          "export const CREDITS = " + json.dumps([{k: c[k] for k in ("id", "title", "file", "url", "author", "license")} for c in credits],
                                                 ensure_ascii=False, indent=1) + ";\n")
    (root / "src" / "clips.js").write_text(js, encoding="utf-8")


main()
