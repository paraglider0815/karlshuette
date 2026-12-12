#!/usr/bin/python3
# Passwortgeschützter Download der Karlshütte-Bilder (CGI, nur Python-Standardbibliothek, kein PHP).
# ZIP und Passwort-Hash liegen außerhalb des Web-Verzeichnisses in ../../karlshuette-data/.
#   POST pw=...&check=1  -> {"ok": true} bzw. 403   (nur Prüfung)
#   POST pw=...          -> ZIP als Download
#   POST probe=1         -> {"ok": true, "file": true|false}  (zeigt die Seite die Diskette?)
import hashlib, hmac, json, os, sys, time, urllib.parse

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "karlshuette-data")
out = sys.stdout.buffer


def reply(status, data):
    out.write(f"Status: {status}\r\nContent-Type: application/json; charset=utf-8\r\n"
              "Cache-Control: no-store\r\nX-Robots-Tag: noindex, nofollow\r\n\r\n".encode())
    out.write(json.dumps(data).encode())
    out.flush()
    sys.exit(0)


def main():
    env = os.environ
    if env.get("HTTPS", "").lower() not in ("on", "1") and env.get("HTTP_X_FORWARDED_PROTO") != "https":
        reply("403 Forbidden", {"ok": False, "error": "https"})
    if env.get("REQUEST_METHOD") != "POST":
        reply("405 Method Not Allowed", {"ok": False})

    length = min(int(env.get("CONTENT_LENGTH") or 0), 4096)          # Formular ist winzig
    form = urllib.parse.parse_qs(sys.stdin.buffer.read(length).decode("utf-8", "replace"))
    pw = (form.get("pw") or [""])[0]

    with open(os.path.join(DATA, "config.json"), encoding="utf-8") as f:
        cfg = json.load(f)
    if (form.get("probe") or [""])[0] == "1":                       # liegt ein Download bereit? (ohne Passwort)
        reply("200 OK", {"ok": True, "file": os.path.isfile(os.path.join(DATA, os.path.basename(cfg["file"])))})
    s = cfg["scrypt"]
    digest = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(s["salt"]), n=s["n"], r=s["r"], p=s["p"], maxmem=64 * 1024 * 1024, dklen=32)
    if not pw or not hmac.compare_digest(digest.hex(), s["hash"]):
        time.sleep(1.0)                                                  # bremst Rateversuche
        reply("403 Forbidden", {"ok": False, "error": "passwort"})
    if (form.get("check") or [""])[0] == "1":
        reply("200 OK", {"ok": True})

    name = os.path.basename(cfg["file"])
    path = os.path.join(DATA, name)
    if not os.path.isfile(path):
        reply("404 Not Found", {"ok": False, "error": "datei"})
    out.write((f"Status: 200 OK\r\nContent-Type: application/zip\r\n"
               f"Content-Disposition: attachment; filename=\"{name}\"\r\n"
               f"Content-Length: {os.path.getsize(path)}\r\n"
               "Cache-Control: no-store\r\nX-Robots-Tag: noindex, nofollow\r\n\r\n").encode())
    with open(path, "rb") as f:
        while chunk := f.read(1 << 20):
            out.write(chunk)
    out.flush()


try:
    main()
except (BrokenPipeError, ConnectionResetError):
    pass                                                                 # Download abgebrochen
