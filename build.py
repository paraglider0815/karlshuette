#!/usr/bin/env python3
"""Baut die Szene als einzelne HTML-Datei (ES-Module als data:-URLs in der Import-Map).

  python3 build.py           -> dist/karlshuette.html  (lokal, Doppelklick; ZIP liegt daneben)
  python3 build.py --server  -> dist/server/           (eigener Server: index.html, download.cgi,
                                                        .htaccess, robots.txt; Download nur mit Passwort)
  python3 build.py --pages   -> docs/index.html        (GitHub Pages: ohne Foto-Diskette)

Die Diskette erscheint nur in der Server-Variante und nur, wenn download.cgi meldet, dass der ZIP dort liegt.
Versionsnummer: Datei VERSION (bei jeder Veröffentlichung erhöhen), dazu das Build-Datum.
"""
import base64, json, pathlib, re, shutil, sys

root = pathlib.Path(__file__).parent
server = "--server" in sys.argv
pages = "--pages" in sys.argv
html = (root / "index.html").read_text(encoding="utf-8")
version = (root / "VERSION").read_text(encoding="utf-8").strip()
import datetime
html = html.replace('id="ver">dev</p>', f'id="ver">v{version} · {datetime.date.today():%d.%m.%Y}</p>', 1)

m = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
imports = json.loads(m.group(1))["imports"]
embedded = {}
for name, rel in imports.items():
    data = (root / rel).read_bytes()
    embedded[name] = "data:text/javascript;base64," + base64.b64encode(data).decode()
html = html.replace(m.group(0), '<script type="importmap">' + json.dumps({"imports": embedded}) + "</script>")

# Tonausschnitte (sounds/*.mp3) als data:-URLs einbetten; audio.js liest sie aus window.__clipData
clip_data = {f"sounds/{f.name}": "data:audio/mpeg;base64," + base64.b64encode(f.read_bytes()).decode()
             for f in sorted((root / "sounds").glob("*.mp3"))}
html = html.replace("</head>", "<script>window.__clipData = " + json.dumps(clip_data) + ";</script>\n</head>", 1)

main = (root / "src/main.js").read_text(encoding="utf-8")
html = html.replace('<script type="module" src="./src/main.js"></script>', '<script type="module">\n' + main + "\n</script>")

zipinfo = root / "dist" / "Bilder_Karlshuette_12_2026.json"
if pages:
    # keine Fotos, keine Diskette
    html = html.replace("</head>", "<style>#floppy, #floppycap, #pwmodal { display: none !important; }</style>\n</head>", 1)
    print("GitHub-Pages-Variante: Diskette ausgeblendet")
elif server and zipinfo.exists():
    info = json.loads(zipinfo.read_text(encoding="utf-8"))
    info.update({"file": "download.cgi", "protected": True})
    html = html.replace("window.__photoZip = null; /*PHOTOZIP*/", "window.__photoZip = " + json.dumps(info) + ";")
    print("Fotos-ZIP eingetragen:", info)
else:
    print("Ohne Diskette (nur die Server-Variante mit Fotos-ZIP zeigt sie)")

if server:
    out_dir = root / "dist" / "server"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / "index.html"
    for f in ("download.cgi", ".htaccess", "robots.txt"):
        shutil.copy2(root / "server" / f, out_dir / f)
    (out_dir / "download.php").unlink(missing_ok=True)
elif pages:
    out = root / "docs" / "index.html"
else:
    out = root / "dist" / "karlshuette.html"
    out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
print(f"{out} ({out.stat().st_size / 1024:.0f} KB)")
