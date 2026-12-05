#!/usr/bin/env python3
"""Erzeugt src/geodata.js aus geo/osm.xml (OpenStreetMap) und geo/dem.json (EU-DEM 25 m).

Szenen-Koordinaten: Hütte im Ursprung und achsenparallel.
  +x = Richtung Kamingiebel (real WNW), -x = Tisch-Giebel (real OSO),
  +z = Türseite (real NNO, zum Erdweg), -z = Rückseite (Böschung, real SSW).
Die Drehung wird aus dem OSM-Grundriss der Karlshütte (way 1147356497) bestimmt.
"""
import json, math, pathlib, xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).parent.parent
LAT0, LON0 = 48.43655, 8.27115
KX, KZ = math.cos(math.radians(LAT0)) * 111320, 110540
RANGE = 650          # Merkmale bis zu dieser Entfernung übernehmen (m)

osm = ET.parse(ROOT / "geo/osm.xml").getroot()
nodes = {n.get("id"): ((float(n.get("lon")) - LON0) * KX, -(float(n.get("lat")) - LAT0) * KZ) for n in osm.iter("node")}
ways = {}
for w in osm.iter("way"):
    ways[w.get("id")] = ({t.get("k"): t.get("v") for t in w.iter("tag")}, [nodes[nd.get("ref")] for nd in w.iter("nd") if nd.get("ref") in nodes])

# --- Ausrichtung aus dem Hüttengrundriss ---
hut = ways["1147356497"][1][:4]
cx, cz = sum(p[0] for p in hut) / 4, sum(p[1] for p in hut) / 4
edges = [(hut[(i + 1) % 4][0] - hut[i][0], hut[(i + 1) % 4][1] - hut[i][1]) for i in range(4)]
ex, ez = max(edges, key=lambda e: math.hypot(*e))
L = math.hypot(ex, ez); ax, az = ex / L, ez / L
if ax < 0: ax, az = -ax, -az            # a zeigt nach OSO (zum Tisch-Giebel)
nx, nz = az, -ax                         # Normale der Türseite (nach NNO)
R = {"xe": -ax, "xs": -az, "ze": nx, "zs": nz}   # sx = xe*E + xs*S ; sz = ze*E + zs*S

def scene(p):
    e, s = p[0] - cx, p[1] - cz
    return [round(R["xe"] * e + R["xs"] * s, 2), round(R["ze"] * e + R["zs"] * s, 2)]

def near(pts):
    return any(math.hypot(p[0] - cx, p[1] - cz) < RANGE for p in pts)

# --- Höhen (relativ zur Hütte) ---
dem = json.loads((ROOT / "geo/dem.json").read_text())
def bil(g, x, z):
    n, o, st, h = g["n"], g["origin"], g["step"], g["h"]
    fx, fz = (x - o) / st, (z - o) / st
    i, j = max(0, min(n - 2, int(math.floor(fx)))), max(0, min(n - 2, int(math.floor(fz))))
    tx, tz = fx - i, fz - j
    a = h[j * n + i] * (1 - tx) + h[j * n + i + 1] * tx
    b = h[(j + 1) * n + i] * (1 - tx) + h[(j + 1) * n + i + 1] * tx
    return a * (1 - tz) + b * tz
hut_elev = bil(dem["fine"], cx, cz)
grids = {k: {"origin": g["origin"], "step": g["step"], "n": g["n"], "h": [round(v - hut_elev, 2) for v in g["h"]]} for k, g in dem.items()}

# --- Merkmale ---
WIDTH = {"grade1": 4.5, "grade2": 4.0, "grade3": 3.6, "grade4": 3.0, "grade5": 2.6}
tracks, streams, cliffs, areas, buildings, pois = [], [], [], [], [], []
for wid, (t, pts) in ways.items():
    if len(pts) < 2 or not near(pts):
        continue
    sp = [scene(p) for p in pts]
    if t.get("highway") == "track":
        tracks.append({"w": WIDTH.get(t.get("tracktype"), 3.2), "surface": t.get("surface", "gravel"),
                       "grade": t.get("tracktype", ""), "name": t.get("name", ""), "pts": sp})
    elif t.get("highway") in ("path", "footway"):
        tracks.append({"w": 1.2, "surface": t.get("surface", "ground"), "grade": "path", "name": t.get("name", ""), "pts": sp})
    elif t.get("waterway") == "stream":
        streams.append({"name": t.get("name", ""), "culvert": t.get("tunnel") == "culvert", "pts": sp})
    elif t.get("natural") == "cliff":
        cliffs.append(sp)
    elif t.get("landuse") == "meadow" or t.get("natural") in ("scrub", "grassland", "heath"):
        areas.append({"type": t.get("landuse") or t.get("natural"), "pts": sp})
    elif t.get("building") and wid != "1147356497":
        c = scene((sum(p[0] for p in pts[:-1]) / (len(pts) - 1), sum(p[1] for p in pts[:-1]) / (len(pts) - 1)))
        e = [scene(p) for p in pts[:2]]
        rot = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])
        sides = sorted(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(2))
        buildings.append({"id": wid, "c": c, "rot": round(rot, 3), "size": [round(s, 1) for s in sides[::-1]]})
for n in osm.iter("node"):
    t = {x.get("k"): x.get("v") for x in n.iter("tag")}
    p = nodes[n.get("id")]
    if math.hypot(p[0] - cx, p[1] - cz) > RANGE:
        continue
    if t.get("waterway") == "waterfall" or t.get("amenity") == "hunting_stand" or t.get("information") == "guidepost":
        pois.append({"type": t.get("waterway") or t.get("amenity") or "guidepost", "name": t.get("name", ""), "p": scene(p)})

data = {"source": "OpenStreetMap-Mitwirkende (ODbL), EU-DEM 25 m via OpenTopoData",
        "rot": R, "hutCenterReal": [round(cx, 2), round(cz, 2)], "hutElevation": round(hut_elev, 1),
        "dem": grids, "tracks": tracks, "streams": streams, "cliffs": cliffs, "areas": areas,
        "buildings": buildings, "pois": pois}
out = ROOT / "src/geodata.js"
out.write_text("// Automatisch erzeugt von tools/make_geodata.py – nicht von Hand bearbeiten.\n"
               "// Daten: © OpenStreetMap-Mitwirkende (ODbL); Höhen: EU-DEM 25 m (Copernicus) via OpenTopoData.\n"
               "export const GEO = " + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")
print(f"Drehung: Längsachse {math.degrees(math.atan2(az, ax)):.1f}° (Ost über Süd), Hütte auf {hut_elev:.1f} m")
print(f"{len(tracks)} Wege, {len(streams)} Bäche, {len(cliffs)} Felsen, {len(areas)} Flächen, {len(buildings)} Gebäude, {len(pois)} POIs -> {out} ({out.stat().st_size // 1024} KB)")
for b in buildings: print("  Gebäude", b)
for p in pois: print("  POI", p)
for s in streams: print("  Bach", s["name"], s["culvert"], s["pts"][:3], "…")
