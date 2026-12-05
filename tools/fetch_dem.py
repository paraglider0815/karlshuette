#!/usr/bin/env python3
"""Lädt Höhen (EU-DEM 25 m) über OpenTopoData für zwei Raster um die Hütte -> geo/dem.json.
Fein: ±320 m, Abstand 20 m; grob: ±1000 m, Abstand 100 m. Koordinaten in Metern (x = Ost, z = Süd)."""
import json, math, pathlib, time, urllib.request

LAT0, LON0 = 48.43655, 8.27115
OUT = pathlib.Path(__file__).parent.parent / "geo" / "dem.json"

def ll(x, z):
    return LAT0 - z / 110540, LON0 + x / (math.cos(math.radians(LAT0)) * 111320)

def fetch(points):
    res = []
    for i in range(0, len(points), 100):
        chunk = points[i:i + 100]
        locs = "|".join(f"{la:.6f},{lo:.6f}" for la, lo in (ll(x, z) for x, z in chunk))
        req = urllib.request.Request("https://api.opentopodata.org/v1/eudem25m",
                                     data=json.dumps({"locations": locs}).encode(),
                                     headers={"Content-Type": "application/json", "User-Agent": "karlshuette-voxel/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            d = json.load(r)
        if d.get("status") != "OK":
            raise SystemExit(d)
        res += [p["elevation"] for p in d["results"]]
        print(f"  {len(res)}/{len(points)}", flush=True)
        time.sleep(1.1)
    return res

grids = {}
for name, R, step in (("fine", 320, 20), ("coarse", 1000, 100)):
    n = 2 * R // step + 1
    pts = [(-R + i * step, -R + j * step) for j in range(n) for i in range(n)]
    print(name, n, "x", n)
    grids[name] = {"origin": -R, "step": step, "n": n, "h": fetch(pts)}
OUT.write_text(json.dumps(grids))
print("->", OUT)
