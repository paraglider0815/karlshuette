#!/usr/bin/env python3
"""Exportiert Fotos der Karlshütte aus der Fotos-Mediathek als ZIP für die Disketten-Schaltfläche.

Auswahl: standardmäßig alle Fotos (keine Videos) des Albums "Karlshütte_NovDez_2026",
auch weiter entfernte. Ohne Album: Fotos mit GPS im Umkreis um die Hütte zwischen VON und BIS.
HEIC wird nach JPEG gewandelt, JPEG/PNG werden unverändert übernommen.
Die Mediathek wird nur lesend geöffnet.

Aufruf:  python3 export_photos.py                      (Album "Karlshütte_NovDez_2026", alle Fotos)
         python3 export_photos.py --radius 10          (Album, nur Fotos im Umkreis von 10 km)
         python3 export_photos.py --album "" [--von 2026-11-20] [--bis 2026-12-31] [--radius 10]
Danach:  python3 build.py   (übernimmt Anzahl/Größe in die Seite)
"""
import argparse, datetime as dt, json, math, pathlib, shutil, sqlite3, subprocess, sys, tempfile, zipfile

HUT = (48.43655, 8.27115)                      # Karlshütte laut OpenStreetMap
LIB = pathlib.Path.home() / "Pictures/Fotos Library.photoslibrary"
ROOT = pathlib.Path(__file__).parent
NAME = "Bilder_Karlshuette_12_2026"
APPLE_EPOCH = 978307200

ap = argparse.ArgumentParser()
ap.add_argument("--von", default="2026-11-20")
ap.add_argument("--bis", default="2026-12-31")
ap.add_argument("--radius", type=float, default=None, help="Umkreis in km (Standard ohne Album: 10)")
ap.add_argument("--album", default="Karlshütte_NovDez_2026", help="Album in Fotos; leer = Auswahl nach Zeitraum/Umkreis")
args = ap.parse_args()
if not args.album and args.radius is None:
    args.radius = 10.0

def km(la, lo):
    p1, p2 = math.radians(HUT[0]), math.radians(la)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lo - HUT[1]) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(a))

t0 = dt.datetime.fromisoformat(args.von).timestamp() - APPLE_EPOCH                 # Ortszeit
t1 = (dt.datetime.fromisoformat(args.bis) + dt.timedelta(days=1)).timestamp() - APPLE_EPOCH

db = sqlite3.connect(f"file:{LIB / 'database/Photos.sqlite'}?mode=ro", uri=True)
if args.album:
    # Album finden; die Verknüpfungstabelle heißt je nach Fotos-Version Z_<n>ASSETS
    alb = db.execute("SELECT Z_PK FROM ZGENERICALBUM WHERE ZTITLE = ? AND ZTRASHEDSTATE = 0", (args.album,)).fetchone()
    if not alb:
        sys.exit(f"Album '{args.album}' nicht gefunden.")
    join = next(t for (t,) in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'Z_[0-9]*ASSETS'")
                if any(c[1].endswith("ALBUMS") for c in db.execute(f"PRAGMA table_info({t})")))
    cols = [c[1] for c in db.execute(f"PRAGMA table_info({join})")]
    ca, cs = next(c for c in cols if c.endswith("ALBUMS")), next(c for c in cols if c.endswith("ASSETS") and not c.startswith("Z_FOK"))
    rows = db.execute(f"""SELECT a.ZDIRECTORY, a.ZFILENAME, a.ZDATECREATED, a.ZLATITUDE, a.ZLONGITUDE
        FROM {join} j JOIN ZASSET a ON a.Z_PK = j.{cs}
        WHERE j.{ca} = ? AND a.ZTRASHEDSTATE = 0 AND a.ZKIND = 0""", (alb[0],)).fetchall()
    sel = rows if args.radius is None else [r for r in rows if r[3] is not None and -90 <= r[3] <= 90 and km(r[3], r[4]) <= args.radius]
    print(f"Album '{args.album}': {len(rows)} Fotos" + ("" if args.radius is None else f", davon {len(sel)} im Umkreis von {args.radius:g} km"))
    dates = sorted(r[2] for r in sel)
    if dates:
        args.von = dt.datetime.fromtimestamp(dates[0] + APPLE_EPOCH).strftime("%Y-%m-%d")
        args.bis = dt.datetime.fromtimestamp(dates[-1] + APPLE_EPOCH).strftime("%Y-%m-%d")
else:
    rows = db.execute(
        """SELECT ZDIRECTORY, ZFILENAME, ZDATECREATED, ZLATITUDE, ZLONGITUDE
           FROM ZASSET WHERE ZTRASHEDSTATE = 0 AND ZKIND = 0
           AND ZDATECREATED >= ? AND ZDATECREATED < ? AND ZLATITUDE BETWEEN -90 AND 90""", (t0, t1)).fetchall()
    sel = [r for r in rows if r[3] != -180 and km(r[3], r[4]) <= args.radius]
    print(f"{len(rows)} Fotos mit GPS im Zeitraum {args.von} bis {args.bis}, davon {len(sel)} im Umkreis von {args.radius:g} km")
db.close()

out_zip = ROOT / "dist" / f"{NAME}.zip"
out_json = ROOT / "dist" / f"{NAME}.json"
out_zip.parent.mkdir(exist_ok=True)
missing, n = 0, 0
with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(out_zip, "w", zipfile.ZIP_STORED) as z:
    used = set()
    for d, f, ts, la, lo in sorted(sel, key=lambda r: r[2]):
        src = LIB / "originals" / d / f
        if not src.exists():
            missing += 1          # nur in iCloud, nicht lokal geladen
            continue
        stamp = dt.datetime.fromtimestamp(ts + APPLE_EPOCH).strftime("%Y-%m-%d_%H-%M-%S")
        name = stamp
        i = 1
        while name in used:
            i += 1; name = f"{stamp}_{i}"
        used.add(name)
        ext = src.suffix.lower()
        if ext in (".heic", ".heif"):
            dst = pathlib.Path(tmp) / f"{name}.jpg"
            subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "92", str(src), "--out", str(dst)],
                           check=True, capture_output=True)
        else:
            dst = pathlib.Path(tmp) / f"{name}{ext}"
            shutil.copy2(src, dst)
        z.write(dst, f"{NAME}/{dst.name}")
        dst.unlink()
        n += 1

size = out_zip.stat().st_size
if n == 0:
    out_zip.unlink()
    out_json.unlink(missing_ok=True)
    print("Keine Fotos exportiert – die Diskette zeigt einen Hinweis statt eines Downloads.")
else:
    out_json.write_text(json.dumps({"file": out_zip.name, "count": n, "mb": round(size / 1e6, 1),
                                    "von": args.von, "bis": args.bis, "radiusKm": args.radius, "album": args.album or None}), encoding="utf-8")
    print(f"{out_zip} – {n} Fotos, {size / 1e6:.1f} MB")
if missing:
    print(f"Achtung: {missing} Fotos liegen nur in iCloud und fehlen (in Fotos laden: Einstellungen > iCloud > 'Originale auf diesen Mac laden').")
sys.exit(0)
