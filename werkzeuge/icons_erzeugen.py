"""Erzeugt die App-Icons (gelber Verlauf, drei weiße Zeilen mit Abhak-Kreis, der erste abgehakt) als PNG – ohne externe Bibliotheken.

Aufruf: python3 werkzeuge/icons_erzeugen.py
"""
import struct
import zlib
from pathlib import Path

ZIEL = Path(__file__).resolve().parent.parent / "app" / "icons"
OBEN = (255, 214, 64)
UNTEN = (255, 176, 0)
WEISS = (255, 255, 255)
SS = 3  # Supersampling für weiche Kanten

ZEILEN = [0.30, 0.50, 0.70]  # Mitte jeder Zeile (y)
KX, KR, KD = 0.27, 0.075, 0.022  # Kreis: Mitte x, Radius, Strichstärke
BALKEN = (0.40, 0.80, 0.028)  # x0, x1, halbe Höhe


def farbe(x, y):
    for i, zy in enumerate(ZEILEN):
        d = ((x - KX) ** 2 + (y - zy) ** 2) ** 0.5
        if i == 0 and d <= KR:  # abgehakt: gefüllter Kreis
            return WEISS
        if abs(d - KR) <= KD / 2:
            return WEISS
        x0, x1, h = BALKEN
        if i == 0:
            x1 -= 0.12
        if x0 <= x <= x1 and abs(y - zy) <= h:
            return WEISS
        # abgerundete Balkenenden
        for ex in (x0, x1):
            if (x - ex) ** 2 + (y - zy) ** 2 <= h * h:
                return WEISS
    return None


def haken(x, y):
    """Haken im ersten Kreis (in Hintergrundfarbe)."""
    zy = ZEILEN[0]
    pts = [(KX - 0.035, zy + 0.0), (KX - 0.008, zy + 0.028), (KX + 0.04, zy - 0.03)]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        dx, dy = bx - ax, by - ay
        t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        if (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= 0.012 ** 2:
            return True
    return False


def png(groesse, pfad):
    zeilen = bytearray()
    n = groesse * SS
    for py in range(groesse):
        zeilen.append(0)
        t = py / (groesse - 1)
        bg = [round(OBEN[i] + (UNTEN[i] - OBEN[i]) * t) for i in range(3)]
        for px in range(groesse):
            summe = [0, 0, 0]
            for sy in range(SS):
                for sx in range(SS):
                    x, y = (px * SS + sx + 0.5) / n, (py * SS + sy + 0.5) / n
                    f = farbe(x, y) or bg
                    if f is WEISS and haken(x, y):
                        f = bg
                    for i in range(3):
                        summe[i] += f[i]
            zeilen.extend(round(v / (SS * SS)) for v in summe)

    def chunk(typ, daten):
        return struct.pack(">I", len(daten)) + typ + daten + struct.pack(">I", zlib.crc32(typ + daten) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", groesse, groesse, 8, 2, 0, 0, 0)
    pfad.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(zeilen), 9)) + chunk(b"IEND", b""))
    print("erstellt", pfad.name)


if __name__ == "__main__":
    ZIEL.mkdir(parents=True, exist_ok=True)
    png(180, ZIEL / "apple-touch-icon.png")
    png(192, ZIEL / "icon-192.png")
    png(512, ZIEL / "icon-512.png")
