#!/usr/bin/env python3
"""Arma catalogo.js con los satélites de aficionado. Fuentes: SatNOGS (frecuencias), Celestrak (órbitas) y la lista
de satélites FM de AMSAT (tonos; copiada a mano abajo, página actualizada el 15/11/2026).
Uso: armar_catalogo.py <carpeta con transmitters.json satellites.json amateur.tle active.tle> <catalogo.js>"""
import datetime, json, re, sys
from pathlib import Path

d = Path(sys.argv[1])
tr = json.loads((d / "transmitters.json").read_text())
sats = {s["norad_cat_id"]: s for s in json.loads((d / "satellites.json").read_text()) if s.get("norad_cat_id")}


def tles(f):
    l = [x.rstrip() for x in (d / f).read_text().splitlines() if x.strip()]
    return {int(l[i + 1][2:7]): (l[i + 1], l[i + 2]) for i in range(0, len(l) - 2, 3) if l[i + 1].startswith("1 ")}


orbitas = tles("active.tle") | tles("amateur.tle")
# catálogo: (nombre en la radio, bajada, subida, tono, activación)  — AMSAT "FM Satellites"
FM = {25544: ("ISS", 437.8, 145.99, 67, 0), 27607: ("SO-50", 436.795, 145.85, 67, 74.4), 43017: ("AO-91", 145.96, 435.25, 0, 0),
      61781: ("AO-123", 435.4, 145.85, 67, 0), 40908: ("LilacSat", 437.2, 144.35, 0, 0), 43678: ("PO-101", 145.9, 437.5, 141.3, 0),
      40931: ("IO-86", 435.88, 145.88, 88.5, 0), 67291: ("RS95S", 436.95, 145.92, 67, 0), 22825: ("AO-27", 436.795, 145.85, 0, 0)}
# TEVEL2: transpondedor FM por agenda (frecuencias de los preajustes del CPS de OpenDMR)
for k, n in enumerate((63217, 63219, 63218, 63213, 63214, 63215, 63238, 63239, 63237), 1):
    FM[n] = ("TEVEL2-%d" % k, 436.4, 145.97, 0, 0)
NOMBRES = {48274: "CSS"}
banda = lambda f: bool(f) and (136 <= f <= 174 or 400 <= f <= 480)
mhz = lambda x: round((x or 0) / 1e6, 4)
grupos = {}
for t in tr:
    n = t.get("norad_cat_id")
    s = sats.get(n)
    if (t.get("alive") and t.get("status") == "active" and s and s["status"] == "in orbit" and n in orbitas
            and t.get("service") == "Amateur" and banda(mhz(t.get("downlink_low")))):
        grupos.setdefault(n, []).append(t)


def corto(n):
    s = sats[n]
    todos = s["name"] + " " + (s.get("names") or "")
    m = re.search(r"\b([A-Z]O-\d{1,3}|RS-?\d{2}S?)\b", todos)
    x = m.group(1) if m else s["name"]
    return (x if len(x) <= 8 else re.sub(r"[ _]", "", x))[:8].strip()


res, usados = [], set()
for n in sorted(set(grupos) | (set(FM) & set(orbitas))):
    l = grupos.get(n, [])
    texto = lambda t: (t.get("description") or "") + " " + (t.get("mode") or "")
    e = {"cat": n, "completo": sats[n]["name"] if n in sats else FM[n][0], "tipos": [], "bajada": 0, "subida": 0, "tono": 0,
         "activacion": 0, "aprsBajada": 0, "aprsSubida": 0, "otraBajada": 0, "otraSubida": 0}
    par = lambda t: (mhz(t["downlink_low"]), mhz(t.get("uplink_low")) if banda(mhz(t.get("uplink_low"))) else 0)

    def tipo(x):
        if x not in e["tipos"]:
            e["tipos"].append(x)

    if n in FM:
        nombre, e["bajada"], e["subida"], e["tono"], e["activacion"] = FM[n]
        tipo("Voz FM")
    else:
        nombre = NOMBRES.get(n) or corto(n)
        for t in l:
            if t.get("mode") in ("FM", "FMN") and par(t)[1] and "SSTV" not in texto(t):
                e["bajada"], e["subida"] = par(t)
                m = re.search(r"(\d{2,3}\.\d) ?(?:Hz|PL)", texto(t))
                e["tono"] = float(m.group(1)) if m else 0
                tipo("Voz FM")
                break
    for t in l:
        x = texto(t)
        if "SSTV" in x:
            tipo("SSTV")
            e["otraBajada"], e["otraSubida"] = e["otraBajada"] or par(t)[0], e["otraSubida"] or par(t)[1]
        elif t.get("mode") == "AFSK" and par(t)[1]:  # APRS de 1200: lo que el handy puede usar
            tipo("APRS")
            if not e["aprsBajada"] or par(t)[0] == 145.825:
                e["aprsBajada"], e["aprsSubida"] = par(t)
        elif "digipeat" in x.lower():
            tipo("Datos")
        elif t.get("mode") in ("USB", "LSB") or "linear" in x.lower():
            tipo("Lineal SSB")
    if not e["bajada"] and not e["aprsBajada"] and not e["otraBajada"] and l:
        t = sorted(l, key=lambda t: (t.get("mode") not in ("USB", "CW", "FM"), t["downlink_low"]))[0]
        e["otraBajada"], e["otraSubida"] = par(t)
    if not e["tipos"]:
        tipo("Baliza")
    base, k = nombre, 2
    while nombre.upper() in usados:
        nombre, k = base[:7] + str(k), k + 1
    usados.add(nombre.upper())
    e["nombre"] = nombre
    e["l1"], e["l2"] = orbitas[n]
    res.append(e)

orden = ["Voz FM", "SSTV", "APRS", "Lineal SSB", "Datos", "Baliza"]
res.sort(key=lambda e: (min(orden.index(x) for x in e["tipos"]), e["nombre"].upper()))
Path(sys.argv[2]).write_text("// Generado por herramientas/armar_catalogo.py el %s. Fuentes: db.satnogs.org, celestrak.org, amsat.org\n"
                             "(function (r) { const C = { fecha: '%s', satelites: %s };\n"
                             "if (typeof module !== 'undefined') module.exports = C; else r.CATALOGO_SAT = C; })(this);\n"
                             % ((datetime.date.today().isoformat(),) * 2 + (json.dumps(res, ensure_ascii=False, separators=(",", ":")),)))
import collections
print(len(res), "satélites:", dict(collections.Counter(e["tipos"][0] for e in res)))
