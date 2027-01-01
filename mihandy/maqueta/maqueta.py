"""Maqueta del CPS propio: genera las pantallas (claro y oscuro) como PNG. Datos inventados."""
import pathlib
from playwright.sync_api import sync_playwright

AQUI = pathlib.Path(__file__).parent
ICO = {  # trazos 24x24, un solo estilo
 "canales": "M4 7h16M4 12h16M4 17h16M9 5v4M15 10v4M7 15v4", "zonas": "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
 "contactos": "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6", "tg": "M9 11a3 3 0 100-6 3 3 0 000 6zM17 12a2.5 2.5 0 100-5M3 20c0-3 3-5 6-5s6 2 6 5M16 15c3 0 5 2 5 5",
 "vfo": "M4 9h16v11H4zM7 9l10-6M9 15a2 2 0 104 0 2 2 0 00-4 0M16 13h1", "escaneo": "M20 12a8 8 0 11-3-6M20 4v5h-5M8 12h8",
 "aprs": "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z", "mensajes": "M3 6h18v12H3zM3 7l9 7 9-7",
 "sat": "M5 9l4-4 4 4-4 4zM11 15l4-4 4 4-4 4zM11 11l2 2M4 16a5 5 0 005 5", "ids": "M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
 "idiomas": "M4 6h9M8 4v2c0 4-2 7-5 8M6 10c1 2 3 4 6 4M13 20l4-9 4 9M14.5 17h5", "mapas": "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
 "temas": "M12 3a9 9 0 100 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7 11h.1M10 7h.1M15 7h.1", "ajustes": "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4",
 "general": "M4 4h16v16H4zM9 10a2 2 0 104 0 2 2 0 00-4 0M7 17c0-4 8-4 8 0M16 8h2", "flash": "M13 2L4 14h7l-1 8 9-12h-7z", "depurar": "M8 9h8v6a4 4 0 01-8 0zM9 9a3 3 0 016 0M3 13h5M16 13h5M4 6l4 4M20 6l-4 4M4 20l4-4M20 20l-4-4",
 "abrir": "M3 6h6l2 2h10v11H3z", "guardar": "M5 4h11l3 3v13H5zM8 4v5h7M8 20v-6h8v6", "nuevo": "M6 3h8l4 4v14H6zM12 11v6M9 14h6",
 "cable": "M9 3v5M15 3v5M6 8h12v4a6 6 0 01-12 0zM12 18v4", "leer": "M12 4v12M7 11l5 5 5-5M5 20h14", "escribir": "M12 20V8M7 13l5-5 5 5M5 4h14",
 "csv": "M4 4h16v16H4zM4 9h16M4 15h16M10 4v16", "mas": "M12 5v14M5 12h14", "lupa": "M11 18a7 7 0 100-14 7 7 0 000 14zM16 16l5 5",
 "copiar": "M9 9h11v11H9zM5 15H4V4h11v1", "pegar": "M8 5H5v16h14V5h-3M9 3h6v4H9z", "borrar": "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14", "editar": "M4 20h4L20 8l-4-4L4 16zM13 7l4 4",
 "subir": "M12 19V5M6 11l6-6 6 6", "ayuda": "M12 21a9 9 0 100-18 9 9 0 000 18zM9 9a3 3 0 115 2c-2 1-2 2-2 3M12 17h.1", "ok": "M4 12l5 5L20 6", "x": "M6 6l12 12M18 6L6 18",
}
def i(n, s=20): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="{ICO[n]}"/></svg>'
def logo(s=34, v=1):
    f = {1: ('#1d4ed8', '<rect x="12" y="15" width="40" height="7" rx="3.5"/><rect x="12" y="29" width="30" height="7" rx="3.5"/><rect x="12" y="43" width="36" height="7" rx="3.5"/>'),
         2: ('#0f766e', '<rect x="15" y="24" width="34" height="32" rx="6"/><rect x="20" y="7" width="8" height="22" rx="3"/><circle cx="32" cy="40" r="8" fill="#0f766e"/>'),
         3: ('#6d28d9', '<circle cx="32" cy="32" r="6"/><path d="M19 45a18 18 0 010-26M45 19a18 18 0 010 26" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>')}[v]
    return f'<svg width="{s}" height="{s}" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{f[0]}"/><g fill="#fff">{f[1]}</g></svg>'

CSS = """
:root{--fondo:#f5f5f7;--panel:#fff;--texto:#1d1d1f;--sub:#5c5c62;--linea:#d2d2d7;--campo:#ececf0;--ac:#1d4ed8;--aviso:#fff1bf;--avl:#6b5000;--ok:#14692b;--okf:#dcf5e3;--err:#ffe3e0;--errl:#a01f18}
.osc{--fondo:#1c1c1e;--panel:#2c2c2e;--texto:#f5f5f7;--sub:#b4b4b9;--linea:#48484a;--campo:#3a3a3c;--ac:#5b8cff;--aviso:#4d3d00;--avl:#ffd966;--ok:#5ee07f;--okf:#173d22;--err:#4d201c;--errl:#ffa49b}
*{box-sizing:border-box;margin:0;padding:0}body{width:1366px;height:768px;overflow:hidden;background:var(--fondo);color:var(--texto);font:17px/1.3 "Segoe UI","Noto Sans",Ubuntu,sans-serif;display:flex;flex-direction:column;position:relative}
header{display:flex;align-items:center;gap:8px;padding:8px 14px;background:var(--panel);border-bottom:1px solid var(--linea)}header b{font-size:19px;margin-right:12px}
.b{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--linea);background:var(--campo);white-space:nowrap}
.v{background:#157a40;border-color:#157a40;color:#fff}.r{background:#b91c1c;border-color:#b91c1c;color:#fff}.p{background:#1d4ed8;border-color:#1d4ed8;color:#fff}.off{color:var(--sub)}
.sp{flex:1}.radio{display:flex;align-items:center;gap:7px;font-size:15px;color:var(--sub)}.pt{width:11px;height:11px;border-radius:6px;background:var(--sub)}
.cuerpo{flex:1;display:flex;min-height:0}nav{width:232px;background:var(--panel);border-right:1px solid var(--linea);padding:4px 8px}
nav h4{font-size:13px;color:var(--sub);margin:7px 8px 2px;letter-spacing:.04em}nav div{display:flex;align-items:center;gap:10px;height:31px;padding:0 10px;border-radius:8px}
nav .on{background:var(--ac);color:#fff;font-weight:600}
main{flex:1;padding:10px 14px;display:flex;flex-direction:column;gap:10px;min-width:0}
.t{display:flex;align-items:center;gap:10px;height:36px}.t h2{font-size:21px}.t small{color:var(--sub);font-size:14px}
.in{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 10px;border:2px solid #7ea2ee;border-radius:8px;background:var(--panel);color:var(--sub);white-space:nowrap}
.f{display:flex;gap:12px;flex:1;min-height:0}.card{background:var(--panel);border:1px solid var(--linea);border-radius:12px;overflow:hidden}
table{width:100%;border-collapse:collapse}th{font-size:14px;color:var(--sub);text-align:left;padding:8px 6px;border-bottom:1px solid var(--linea)}td{height:33px;padding:0 6px;border-bottom:1px solid var(--linea);white-space:nowrap}
tr.on td{background:var(--ac);color:#fff}.tag{font-size:13px;font-weight:600;border:1px solid currentColor;border-radius:6px;padding:0 6px}
.lado{width:340px;padding:12px}.lado h3{font-size:18px;margin-bottom:8px}.g{display:grid;grid-template-columns:114px 1fr;gap:7px 8px;align-items:center}.g .in{color:var(--texto)}.g label{font-size:15px;color:var(--sub)}
.seg{display:flex;background:var(--campo);border-radius:9px;padding:3px}.seg span{flex:1;text-align:center;border-radius:7px;padding:2px 0;font-size:15px}.seg .on{background:var(--ac);color:#fff;font-weight:600}
footer{height:28px;border-top:1px solid var(--linea);background:var(--panel);display:flex;align-items:center;gap:18px;padding:0 14px;font-size:14px;color:var(--sub)}
.velo{position:absolute;inset:0;background:#0008;display:flex;align-items:center;justify-content:center}.dlg{width:560px;background:var(--panel);border-radius:14px;padding:22px 26px;box-shadow:0 16px 40px #0008}
.dlg h3{font-size:21px;margin-bottom:12px}.dlg p{margin:8px 0}.fin{display:flex;justify-content:flex-end;gap:10px;margin-top:18px}
.aviso{padding:8px 12px;border-radius:8px;background:var(--aviso);color:var(--avl)}.bien{background:var(--okf);color:var(--ok)}.mal{background:var(--err);color:var(--errl)}
.barra{height:14px;border-radius:7px;background:var(--campo);overflow:hidden;margin:10px 0}.barra i{display:block;height:100%;width:62%;background:repeating-linear-gradient(45deg,var(--ac) 0 10px,#8fb0ff 10px 20px)}
.menu{position:absolute;width:290px;background:var(--panel);border:1px solid var(--linea);border-radius:12px;padding:6px;box-shadow:0 14px 30px #0007}
.menu div{display:flex;align-items:center;gap:12px;height:36px;padding:0 10px;border-radius:8px}.menu div span{margin-left:auto;font-size:14px;color:var(--sub)}.menu .on{background:var(--ac);color:#fff}.menu .on span{color:#fff}.menu hr{border:0;border-top:1px solid var(--linea);margin:5px}.menu .q{color:var(--errl)}
.centro{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}.suelta{border:3px dashed var(--ac);border-radius:16px;padding:26px 60px;color:var(--sub)}
"""
NAV = [("PROGRAMACIÓN", [("canales","Canales"),("zonas","Zonas"),("contactos","Contactos"),("tg","Listas TG"),("vfo","VFO"),("escaneo","Escaneo")]),
       ("COMUNICACIÓN", [("aprs","APRS"),("mensajes","Mensajes"),("sat","Satélites"),("ids","IDs DMR")]),
       ("MAPAS", [("mapas","Mapas")]),
       ("RADIO", [("general","General"),("ajustes","Ajustes de radio"),("temas","Temas"),("idiomas","Idiomas"),("flash","Instalar firmware"),("depurar","Depuración")])]

def pagina(main, sel="Canales", tema="", conectado=True, encima="", pie="1 cambio sin escribir en la radio"):
    nav = "".join(f"<h4>{g}</h4>" + "".join(f'<div class="{"on" if n==sel else ""}">{i(k)}{n}</div>' for k, n in l) for g, l in NAV)
    est = ('<span class="radio"><span class="pt" style="background:#1e9e47"></span>DM-32UV conectada</span>' if conectado else '<span class="radio"><span class="pt"></span>Sin conectar</span>')
    botones = (f'<span class="b">{i("leer")}Leer de la radio</span><span class="b p">{i("escribir")}Escribir en la radio</span>' if conectado else f'<span class="b p">{i("cable")}Conectar</span>')
    return f"""<!doctype html><meta charset=utf-8><style>{CSS}</style><body class="{tema}"><header>{logo(30,2)}<b>MiHandy</b>
    <span class="b">{i("nuevo")}Nuevo</span><span class="b">{i("abrir")}Abrir</span><span class="b">{i("guardar")}Guardar</span><span class="b">{i("csv")}CSV ▾</span><span class="sp"></span>{est}{botones}<span class="b">{i("ayuda")}Ayuda</span></header>
    <div class="cuerpo"><nav>{nav}</nav><main>{main}</main></div><footer><span>{pie}</span><span class="sp"></span><span>Versión 0.1.0 · maqueta con datos inventados</span></footer>{encima}</body>"""

FILAS = [("Repetidora Centro","DMR","438.1250","430.5250","CC 1","Local 9","5 W"),("Hotspot Casa","DMR","434.0000","434.0000","CC 1","Argentina 722","50 mW"),
 ("Directo VHF","FM","145.5000","145.5000","—","—","5 W"),("Repetidora Sierra","FM","147.1200","147.7200","88.5","—","5 W"),("Simplex UHF","DMR","433.4500","433.4500","CC 1","TG 99","1 W"),
 ("Enlace Norte","YSF","438.6500","431.0500","—","—","3 W"),("Clima Aviación","AM","118.3000","solo Rx","—","—","—"),("Emergencias","FM","146.9700","146.3700","123.0","—","10 W"),
 ("P25 Prueba","P25","439.2000","439.2000","293","TG 1","1 W"),("Bomberos (escucha)","FM","154.2000","solo Rx","—","—","—"),("APRS 144.930","FM","144.9300","144.9300","—","—","5 W"),
 ("Satélite ISS","FM","437.8000","145.9900","67.0","—","5 W"),("Radio FM Local","FM","99.5000","solo Rx","—","—","—"),("Móvil a móvil","DMR","446.0750","446.0750","CC 1","TG 9","1 W"),("Camping","FM","446.1000","446.1000","—","—","2 W")]

def canales():
    tr = "".join(f'<tr class="{"on" if n==0 else ""}"><td>{n+1}</td><td>{f[0]}</td><td><span class="tag">{f[1]}</span></td>' + "".join(f"<td>{x}</td>" for x in f[2:]) + '<td>⋯</td></tr>' for n, f in enumerate(FILAS))
    campo = lambda a, b: f'<label>{a}</label><span class="in">{b}</span>'
    return f"""<div class="t"><h2>Canales</h2><small>15 de 1024</small><span class="sp"></span><span class="in" style="width:240px">{i("lupa",18)}Buscar canal</span><span class="b v">{i("mas",18)}Añadir</span></div>
    <div class="f"><div class="card" style="flex:1"><table><tr><th>N.º</th><th>Nombre</th><th>Modo</th><th>Rx MHz</th><th>Tx MHz</th><th>Tono/CC</th><th>Contacto</th><th>Pot.</th><th></th></tr>{tr}</table></div>
    <div class="card lado"><h3>Canal 1</h3><div class="g">{campo("Nombre","Repetidora Centro")}<label>Modo</label><div class="seg"><span>FM</span><span class="on">DMR</span><span>YSF</span><span>Más ▾</span></div>
    {campo("Recibe (MHz)","438.1250")}{campo("Transmite (MHz)","430.5250")}{campo("Potencia","5 W ▾")}{campo("Código de color","1 ▾")}{campo("Ranura (TS)","2 ▾")}{campo("Contacto","Local 9 ▾")}{campo("Lista TG","Argentina ▾")}{campo("Zona","Ciudad ▾")}{campo("APRS","Ninguno ▾")}{campo("Escaneo","Incluir ▾")}</div></div></div>"""

def vacio(conectado):
    return f"""<div class="t"><h2>Canales</h2><small>0 de 1024</small></div><div class="card centro" style="flex:1">{logo(72,2)}<h2>Todavía no hay canales</h2>
    <p>Leé lo que tiene tu radio, o abrí un archivo que hayas guardado.</p><div style="display:flex;gap:10px"><span class="b p">{i("leer" if conectado else "cable")}{"Leer de la radio" if conectado else "Conectar la radio"}</span></div>
    <div class="suelta">Soltá acá un archivo de la radio o una planilla CSV</div></div>"""

def bienvenida():
    pasos = "".join(f'<div class="card" style="width:300px;padding:18px"><h3>{n}. {t}</h3><p style="margin-top:8px;color:var(--sub)">{d}</p></div>' for n, t, d in [(1,"Conectá el cable","Enchufalo a la compu y al handy, y prendé la radio."),(2,"Leé tu radio","Traemos tus canales. No se modifica nada en el handy."),(3,"Guardá una copia","Antes de cambiar algo, guardala en tu compu.")])
    return f"""<div class="centro">{logo(80,2)}<h2 style="font-size:28px">Bienvenido a MiHandy</h2><p>Programá tu DM-32UV en tres pasos</p><div style="display:flex;gap:14px;text-align:left">{pasos}</div>
    <div style="display:flex;gap:10px"><span class="b p">{i("cable")}Conectar la radio</span><span class="b">Probar con un ejemplo</span></div></div>"""

def mapa(w, h, escala=1):
    calles = "".join(f'<path d="M{x} -40L{x+90} {h+40}"/>' for x in range(-60, w, 62)) + "".join(f'<path d="M-20 {y+40}L{w+20} {y-20}"/>' for y in range(0, h+60, 55))
    curvas = "".join(f'<ellipse cx="{w*.82}" cy="{h*.2}" rx="{r*1.5}" ry="{r}" transform="rotate(20 {w*.82} {h*.2})"/>' for r in (25, 48, 72, 98, 126))
    return f'<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" style="background:#eef0e8;display:block"><g stroke="#c49a6c" fill="none" stroke-width="1">{curvas}</g><path d="M-10 {h*.72}C{w*.3} {h*.55} {w*.45} {h*.95} {w+10} {h*.68}" stroke="#6fb1ea" stroke-width="{16*escala}" fill="none"/><g stroke="#9a9a9a" stroke-width="{3*escala}">{calles}</g><path d="M-10 {h*.3}L{w+10} {h*.45}" stroke="#d9480f" stroke-width="{7*escala}"/><path d="M{w*.15} -10L{w*.6} {h+10}" stroke="#333" stroke-width="3" stroke-dasharray="10 6"/></svg>'

def mapas():
    chk = lambda t: f'<span class="b" style="height:30px">☑ {t}</span>'
    return f"""<div class="t"><h2>Mapas</h2><small>Sin depender de otra página: es parte del programa</small></div><div class="f">
    <div class="card" style="flex:1;position:relative">{mapa(776, 623)}<div style="position:absolute;left:10px;top:10px;display:flex;gap:8px"><span class="in" style="width:280px">{i("lupa",18)}Buscar ciudad o dirección</span><span class="b">+</span><span class="b">−</span></div>
    <div style="position:absolute;left:250px;top:190px;width:260px;height:260px;border:4px solid #1d4ed8;background:#1d4ed820"></div></div>
    <div class="card lado" style="display:flex;flex-direction:column;gap:6px"><h3>1. Elegí la zona</h3><div class="seg"><span>3 km</span><span>5 km</span><span class="on">10 km</span><span>20 km</span><span>30 km</span></div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">{chk("Calles")}{chk("Agua")}{chk("Vías")}{chk("Curvas cada 20 m")}</div><span class="b v" style="justify-content:center">{i("mas",18)}Preparar esta zona</span>
    <h3 style="margin:4px 0 0">2. Zonas preparadas</h3><table><tr><td>Centro</td><td>10 km</td><td>612 KB</td><td>⋯</td></tr><tr><td>Sierras</td><td>20 km</td><td>1.140 KB</td><td>⋯</td></tr></table>
    <div class="barra" style="margin:0"><i style="width:43%"></i></div><small>Ocupado: 1.752 de 4.032 KB (43 %)</small><span class="b p" style="justify-content:center">{i("escribir")}Cargar en el handy</span>
    <div style="display:flex;gap:10px;align-items:center"><div style="border:6px solid #222;border-radius:10px;overflow:hidden">{mapa(108,144,.5)}</div><small>Cómo se va a ver<br>Vista: 1 km</small></div></div></div>"""

def dlg(t, cuerpo, botones): return f'<div class="velo"><div class="dlg"><h3>{t}</h3>{cuerpo}<div class="fin">{botones}</div></div></div>'
confirmar = dlg("¿Escribir en la radio?", '<p>Se van a escribir <b>15 canales, 3 zonas y 8 contactos</b>.</p><p class="aviso">⚠ Lo que hay en la radio se reemplaza. No la apagues ni saques el cable.</p><p>☑ Guardar antes una copia de lo que tiene la radio</p>', f'<span class="b r">{i("x",18)}Cancelar</span><span class="b v">{i("ok",18)}Escribir</span>')
trabajando = dlg("Escribiendo en la radio…", '<p>Canales: 9 de 15</p><div class="barra"><i></i></div><p>62 % · no apagues la radio ni saques el cable</p>', '<span class="b r">Detener</span>')
listo = dlg("✔ Listo", '<p class="bien aviso">Se escribieron 15 canales, 3 zonas y 8 contactos, y se comprobaron leyéndolos de nuevo.</p><p>Copia anterior guardada en <b>Documentos/MiHandy</b>.</p>', '<span class="b">Ver carpeta</span><span class="b v">Aceptar</span>')
error = dlg("✖ No se pudo leer la radio", '<p class="mal aviso">La radio no contesta. No se modificó nada.</p><p>1. Revisá que esté prendida.<br>2. Apretá bien los dos conectores del cable.<br>3. Cerrá otros programas que usen el cable.</p>', '<span class="b r">Cerrar</span><span class="b p">Reintentar</span>')
def fila(k, t, a="", c=""): return f'<div class="{c}">{i(k,19)}{t}<span>{a}</span></div>'
menu = '<div class="menu" style="left:420px;top:230px">' + fila("editar","Editar","Enter","on") + fila("copiar","Copiar","Ctrl+C") + fila("pegar","Pegar","Ctrl+V") + fila("mas","Duplicar","Ctrl+D") + fila("zonas","Agregar a una zona","›") + fila("subir","Mover arriba","Alt+↑") + "<hr>" + fila("borrar","Quitar canal","Supr","q") + "</div>"

PANTALLAS = [("1-canales", dict(main=canales())), ("2-mapas", dict(main=mapas(), sel="Mapas", pie="2 zonas de mapa preparadas")),
 ("3-primer-uso", dict(main=bienvenida(), conectado=False, pie="Sin archivo abierto")), ("4-lista-vacia", dict(main=vacio(True), pie="Sin cambios")),
 ("5-clic-derecho", dict(main=canales(), encima=menu)), ("6-confirmar", dict(main=canales(), encima=confirmar)), ("7-trabajando", dict(main=canales(), encima=trabajando)),
 ("8-listo", dict(main=canales(), encima=listo, pie="Todo escrito en la radio")), ("9-error", dict(main=vacio(True), encima=error, pie="Sin cambios"))]

# ---- resto de las secciones ----
def tit(n, sub="", der=""): return f'<div class="t"><h2>{n}</h2><small>{sub}</small><span class="sp"></span>{der}</div>'
ANADIR = f'<span class="b v">{i("mas",18)}Añadir</span>'
def busca(t): return f'<span class="in" style="width:230px">{i("lupa",18)}{t}</span>'
def tabla(cab, filas, sel=True): return "<table><tr>" + "".join(f"<th>{c}</th>" for c in cab) + "</tr>" + "".join(f'<tr class="{"on" if sel and n==0 else ""}">' + "".join(f"<td>{x}</td>" for x in f) + "</tr>" for n, f in enumerate(filas)) + "</table>"
def card(t, c, est="flex:1"): return f'<div class="card" style="{est};padding:12px;display:flex;flex-direction:column;gap:9px">' + (f"<h3 style=\'font-size:18px\'>{t}</h3>" if t else "") + c + "</div>"
def form(l): return '<div class="g" style="grid-template-columns:190px 1fr">' + "".join(f"<label>{a}</label>{b}" for a, b in l) + "</div>"
def inp(t): return f'<span class="in">{t}</span>'
def seg(o, n=0): return '<div class="seg">' + "".join(f'<span class="{"on" if k==n else ""}">{x}</span>' for k, x in enumerate(o)) + "</div>"
def sw(on): return f'<span style="display:flex;align-items:center;gap:8px"><span style="width:48px;height:26px;border-radius:13px;background:{"var(--ok)" if on else "var(--campo)"};border:1px solid var(--linea);display:flex;align-items:center;justify-content:{"flex-end" if on else "flex-start"};padding:2px"><span style="width:20px;height:20px;border-radius:10px;background:#fff;color:#111;font-size:13px;display:flex;align-items:center;justify-content:center">{"✓" if on else "✕"}</span></span>{"Sí" if on else "No"}</span>'
def nota(t): return f'<p style="font-size:15px;color:var(--sub)">{t}</p>'
def bot(k, t, c=""): return f'<span class="b {c}" style="justify-content:center">{i(k,18)}{t}</span>'
def fila2(*c): return '<div class="f">' + "".join(c) + "</div>"
def par(t, izq, der, a, b):
    l = tabla(["Nombre","Canales" if t=="Zonas" else "Contactos"], izq)
    en = tabla([a], [[x+' <span style="float:right">⋯</span>'] for x in der[0]], False); di = tabla(["Disponibles"], [[x+' <span style="float:right">＋</span>'] for x in der[1]], False)
    return tit(t, b, ANADIR) + fila2(card("", l, "width:340px"), card("", en), card("", busca("Buscar")+di))

zonas = par("Zonas", [["Ciudad",6],["Sierra",4],["Viaje",9]], (["Repetidora Centro","Hotspot Casa","Directo VHF","Simplex UHF","Emergencias","APRS 144.930"], ["Repetidora Sierra","Enlace Norte","Clima Aviación","P25 Prueba","Camping","Satélite ISS"]), "Canales en la zona (se ordenan arrastrando)", "3 zonas · hasta 80 canales cada una")
listas = par("Listas TG", [["Argentina",5],["Mundo",4],["Local",2]], (["Local 9","Argentina 722","Provincia","Emergencia","Charla"], ["Mundial 91","Latinoamérica","Eco 9990","Regional"]), "Contactos en la lista", "3 listas")
contactos = tit("Contactos","8 contactos", busca("Buscar contacto")+ANADIR) + fila2(card("", tabla(["N.º","Nombre","ID","Tipo","Ranura"], [[1,"Local 9","9","Grupo","—"],[2,"Argentina 722","722","Grupo","TS 1"],[3,"Mundial 91","91","Grupo","—"],[4,"Eco","9990","Privado","TS 2"],[5,"Provincia","7221","Grupo","—"],[6,"Emergencia","112","Grupo","—"],[7,"Todos","16777215","Todos","—"],[8,"Charla","9","Grupo","—"]])), card("Contacto 1", form([("Nombre",inp("Local 9")),("ID DMR",inp("9")),("Tipo",seg(["Grupo","Privado","Todos"])),("Sobrescribir ranura",seg(["No","TS 1","TS 2"]))]), "width:430px"))
vfo = tit("VFO","Las dos frecuencias libres de la radio") + fila2(*[card(n, form([("Modo",seg(["FM","DMR","YSF","Más ▾"],m)),("Recibe (MHz)",inp(rx)),("Transmite (MHz)",inp(tx)),("Potencia",inp("Como la radio ▾")),("Solo recibir",sw(False)),("Límite de transmisión",inp("180 s ▾")),("Subtono al recibir",inp("Ninguno ▾")),("Subtono al transmitir",inp(st)),("Ancho de banda",seg(["12,5 kHz","25 kHz"],1)),("Paso",inp("12,5 kHz ▾")),("Escaneo desde",inp("144.0000")),("Escaneo hasta",inp("148.0000"))])) for n, m, rx, tx, st in [("VFO A",0,"145.5000","145.5000","88.5 ▾"),("VFO B",1,"438.1250","430.5250","Ninguno ▾")]])
escaneo = tit("Bloqueos de escaneo","Lo que el escaneo saltea") + fila2(card("Frecuencias bloqueadas (3 de 32)", tabla(["Frecuencia",""], [["145.2375 MHz","⋯"],["148.7750 MHz","⋯"],["439.0000 MHz","⋯"]], False) + bot("mas","Añadir frecuencia","v") + nota("En la radio: mantené apretado * durante el escaneo.")), card("Canales bloqueados (2)", tabla(["Canal","Se saltea en",""], [["Clima Aviación","Escaneo de zona","⋯"],["Radio FM Local","Escaneo total","⋯"]], False) + nota("También se cambia en cada canal. Los bloqueos «hasta apagar» existen solo en la radio.")))
aprs = tit("APRS","2 configuraciones", ANADIR) + fila2(card("", tabla(["N.º","Nombre","SSID","Vía","Canales"], [[1,"Portátil","7","WIDE1-1",3],[2,"Auto","9","WIDE2-1",1]]) + nota("Cada canal elige qué configuración usa para sus balizas.")), card("Portátil", form([("Nombre",inp("Portátil")),("SSID",inp("7 ▾")),("Vía 1",inp("WIDE1-1")),("Vía 2",inp("WIDE2-1")),("Ícono en el mapa",inp("[ Persona ▾")),("Comentario",inp("Saludos desde el handy")),("Latitud fija",inp("—")),("Longitud fija",inp("—"))]), "width:470px"))
mensajes = tit("Mensajes","3 recibidos · 1 enviado", bot("csv","Exportar CSV")+bot("borrar","Borrar elegidos")) + fila2(card("", seg(["Recibidos 3","Enviados 1"]) + tabla(["☐","De","Texto","Fecha"], [["☐","Contacto 1","Llego en diez minutos","14/12 18:02"],["☐","Contacto 2","Probando, ¿se escucha?","13/12 09:41"],["☐","Contacto 3","Gracias, buen viaje","12/12 21:15"]], False)), card("Textos rápidos (4 de 16)", tabla(["#","Texto"], [[n+1,t] for n,t in enumerate(["Estoy en camino","Llego en diez minutos","No puedo hablar, escribime","Todo bien","","","","","","",""])], False) + nota("En la radio se eligen con # al escribir. Hasta 63 caracteres."), "width:440px"))
satelites = tit("Satélites","Elegidos 3 de 25", busca("Buscar satélite")+bot("abrir","Importar")+bot("guardar","Exportar")+ANADIR) + '<p class="aviso bien">✔ Órbitas actualizadas hoy. Se vuelven a descargar solas antes de escribir.</p>' + card("", tabla(["","Nombre","Bajada","Subida","Tono","APRS","Próximo pase"], [["☑","ISS","437.80000","145.99000","67.0","437.82500","18:40"],["☑","SO-50","436.79500","145.85000","67.0","—","19:12"],["☑","AO-91","145.96000","435.25000","67.0","—","21:05"],["☐","AO-123","435.40000","145.85000","67.0","—","—"],["☐","PO-101","145.90000","437.50000","141.3","—","—"],["☐","RS-44","435.64000","145.99500","—","—","—"],["☐","IO-117","435.31000","435.31000","—","435.31000","—"]], False))
ids = tit("IDs DMR","La radio muestra indicativo y nombre de quien llama") + fila2(card("1. Bajar la lista", nota("Se baja de radioid.net y después se abre acá.") + bot("leer","Descargar user.csv") + bot("abrir","Abrir archivo CSV","") + '<p class="aviso bien">✔ user.csv: 310.214 IDs</p>'), card("2. Cuáles guardar", nota("Solo los que empiecen con (vacío: todos)") + inp("722 724") + nota("722 es Argentina. Se separan con espacios.") + "<p><b>Van a entrar 4.812 IDs</b></p>"), card("3. Escribir en la radio", nota("No borra canales ni ajustes.") + bot("escribir","Escribir IDs","p") + '<div class="barra"><i style="width:2%"></i></div>' + nota("Espacio usado: 2 %")))
idiomas = tit("Idiomas y fuentes","Para ver los menús de la radio en tu idioma") + fila2(card("Para cargar", nota("Bajá la carpeta de idiomas de OpenDMR, descomprimila y elegila acá.") + bot("abrir","Elegir carpeta") + bot("nuevo","Elegir archivos") + tabla(["","Archivo","Tamaño"], [["☑","es.json","32 KB"],["☐","pt.json","31 KB"],["☐","cjk.bin","912 KB"]], False) + bot("escribir","Escribir en la radio","p")), card("En la radio", tabla(["Idioma","Estado"], [["English","De fábrica"],["Español","✔ Igual al tuyo"]], False) + nota("Lo que ya está igual no se vuelve a escribir.")))
colores = ["#0b1f33","#f4f1e4","#dbeafe","#2b2f33","#2a1a05","#000000"]
def pant(bg, fg, w=92, h=122): return f'<div style="width:{w}px;height:{h}px;background:{bg};color:{fg};border:5px solid #222;border-radius:9px;font-size:13px;padding:6px;text-align:center">12:40<br><b style="font-size:{15 if w<130 else 22}px">438.125</b><br>Centro<br>DMR · TS2</div>'
temas = tit("Temas","Los colores de la pantalla de la radio", bot("abrir","Importar")+bot("guardar","Exportar")+f'<span class="b v">{i("mas",18)}Nuevo tema</span>') + fila2(card("Temas incluidos", '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:center">' + "".join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px;border-radius:10px;border:3px solid {"var(--ac)" if n=="Mar profundo" else "transparent"}">{pant(c, "#fff" if n not in ("Luz solar","Cielo claro") else "#111")}<span style="font-size:15px">{n}</span></div>' for n, c in zip(["Mar profundo","Luz solar","Cielo claro","Grafito","Ámbar nocturno","Alto contraste"], colores)) + "</div>"), card("Mar profundo", '<div style="display:flex;gap:16px">' + pant(colores[0],"#fff",190,250) + '<div style="flex:1">' + form([(a, f'<span class="in"><span style="width:18px;height:18px;border-radius:4px;background:{c}"></span>{c}</span>') for a, c in [("Fondo","#0b1f33"),("Texto","#ffffff"),("Acento","#38bdf8"),("Aviso","#fbbf24")]]).replace("190px","80px") + "</div></div>" + form([("Tipo",seg(["Oscuro","Claro"]))]) + bot("copiar","Copiar como tema nuevo"), "width:500px"))
general = tit("General","Quién sos y la pantalla de inicio") + fila2(card("Identidad", form([("Indicativo",inp("LU0XXX")),("ID DMR",inp("7220000")),("ID NXDN",inp("—")),("Indicativo D-STAR",inp("LU0XXX")),("Repetidor / hotspot",inp("LU0XXX")),("Módulo",seg(["—","A","B","C","D"],2)),("MY2",inp("32UV")),("YOUR",inp("CQCQCQ")),("Mensaje de inicio",inp("73 y buena radio"))])), card("Imagen de inicio", '<div style="display:flex;gap:16px">' + pant("#0f766e","#fff",180,240) + '<div style="display:flex;flex-direction:column;gap:10px;flex:1">' + seg(["Rellenar","Completa"]) + form([("Difuminado",sw(True))]).replace("190px","110px") + bot("abrir","Elegir imagen") + bot("borrar","Quitar imagen") + nota("240 × 320. Activá «Pantalla de inicio» en Ajustes.") + "</div></div>", "width:520px"))
def aj(t, l): return card(t, form(l).replace("190px","200px"))
ajustes = tit("Ajustes de radio","Lo mismo que el menú de la radio", bot("leer","Valores de fábrica")) + fila2(aj("Pantalla", [("Tamaño de letra",seg(["Normal","Grande"],1)),("Brillo",inp("80 % ▾")),("Apagar luz",inp("30 s ▾")),("Pantalla de inicio",sw(True)),("Tema",inp("Mar profundo ▾"))]), aj("Sonido", [("Volumen de avisos",inp("5 ▾")),("Tono al transmitir",sw(True)),("Roger beep",sw(False)),("Anuncio por voz",sw(False))])) + fila2(aj("Radio", [("Recepción ampliada",sw(False)),("Silenciador",inp("4 ▾")),("Ahorro de batería",sw(True)),("Límite de transmisión",inp("180 s ▾"))]), aj("GPS y APRS", [("GPS",sw(True)),("Baliza cada",inp("5 min ▾")),("Zona horaria",inp("UTC −3 ▾")),("Mostrar distancia",sw(True))]))
flash = tit("Instalar firmware","Instalar, actualizar, copiar y restaurar") + '<p class="aviso">⚠ Antes de instalar, guardá una copia completa de tu radio. Tiene la calibración, que es única.</p>' + fila2(card("1. Copia de seguridad", nota("Solo lee. Tarda unos 15 minutos.") + bot("leer","Copiar mi radio","p")), card("2. Carpeta de OpenDMR", nota("La versión descomprimida.") + bot("abrir","Elegir carpeta") + '<p class="aviso bien">✔ OpenDMR 0.12.8 · es compatible</p>'), card("3. Instalar", nota("No toca el arranque ni la calibración.") + bot("flash","Actualizar OpenDMR","v") + bot("flash","Instalar en radio original")), card("Si algo salió mal", bot("copiar","Restaurar una copia") + bot("cable","La radio no arranca"))) + card("Registro", nota("12:40 · Radio conectada: DM-32UV<br>12:41 · Copia guardada y comprobada"), "height:120px")
depurar = tit("Depuración","Para informar un problema") + fila2(card("Registro de fallas", nota("Cuando algo falla, la radio anota una línea y la conserva aunque se apague.") + bot("guardar","Guardar el registro","")), card("Registro de recepción", nota("Los últimos 8 minutos de señal DMR. Útil si escuchás cortes.") + bot("guardar","Guardar la recepción")), card("Informe de error", nota("Arma un archivo sin tus contactos ni frecuencias. Se ve antes de mandarlo.") + bot("ver" if "ver" in ICO else "ayuda","Armar informe")))
acerca = dlg("Acerca de", f'<div style="display:flex;gap:18px;align-items:center">{logo(96,2)}<div><h2>MiHandy 0.1.0</h2><p>Programador para Baofeng DM-32UV con OpenDMR</p></div></div><p><b>Desarrolla:</b> Pablo Martínez</p><p>Esta app fue creada con la ayuda de Claude (Anthropic).</p><p style="color:var(--sub);font-size:15px">No es un producto oficial de Baofeng ni de OpenDMR. Mapas: © colaboradores de OpenStreetMap.</p>', '<span class="b">Licencias</span><span class="b v">Aceptar</span>')
ayuda = tit("Ayuda","Cómo se usa (F1)", busca("Buscar en la ayuda")) + fila2(card("Temas", tabla(["Elegí uno"], [[x] for x in ["Primer uso","Canales","Zonas","Mapas","Instalar firmware","Si la radio no conecta","Atajos del teclado","Acerca de"]]), "width:300px"), card("Primer uso", "<p>1. Enchufá el cable a la compu y al handy.</p><p>2. Prendé la radio.</p><p>3. Apretá <b>Conectar</b> y elegí el cable en la lista.</p><p>4. Apretá <b>Leer de la radio</b>.</p><p>5. Apretá <b>Guardar</b>: esa es tu copia.</p><p>6. Hacé los cambios y apretá <b>Escribir en la radio</b>.</p>" + nota("Para conectar hace falta Google Chrome o Microsoft Edge.")))
RESTO = [("10-zonas",zonas,"Zonas"),("11-contactos",contactos,"Contactos"),("12-listas-tg",listas,"Listas TG"),("13-vfo",vfo,"VFO"),("14-escaneo",escaneo,"Escaneo"),("15-aprs",aprs,"APRS"),("16-mensajes",mensajes,"Mensajes"),("17-satelites",satelites,"Satélites"),("18-ids",ids,"IDs DMR"),("19-general",general,"General"),("20-ajustes",ajustes,"Ajustes de radio"),("21-temas",temas,"Temas"),("22-idiomas",idiomas,"Idiomas"),("23-firmware",flash,"Instalar firmware"),("24-depuracion",depurar,"Depuración"),("26-ayuda",ayuda,"")]
PANTALLAS += [(n, dict(main=m, sel=s)) for n, m, s in RESTO] + [("25-acerca", dict(main=canales(), encima=acerca))]

nombres = "".join(f'<div style="display:flex;align-items:center;gap:24px;background:{bg};color:{fg};padding:18px 26px;border-radius:14px">{logo(128,v)}{logo(64,v)}{logo(32,v)}{logo(16,v)}<div><h2>{n}</h2><p>{d}</p></div></div>'
    for bg, fg in [("#f5f5f7","#1d1d1f")] for v, n, d in [(1,"A · Canalero","Ícono: lista de canales"),(2,"B · MiHandy","Ícono: el handy"),(3,"C · Sintonía","Ícono: señal de radio")])

with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 1366, "height": 768})
    for nom, a in PANTALLAS:
        for tema, suf in (("", "claro"), ("osc", "oscuro")):
            g.set_content(pagina(tema=tema, **a)); g.screenshot(path=AQUI / f"{nom}-{suf}.png")
            sobra = g.evaluate("""()=>[...document.querySelectorAll('nav,main,.card,.dlg')].filter(e=>e.scrollHeight>e.clientHeight+2).map(e=>e.tagName+'.'+e.className+' '+(e.scrollHeight-e.clientHeight))""")
            if sobra and not suf == "oscuro": print(nom, "se corta:", sobra)
    g.set_viewport_size({"width": 760, "height": 640})
    g.set_content(f'<style>body{{font:18px "Noto Sans",sans-serif;display:flex;flex-direction:column;gap:14px;padding:16px;background:#fff}}</style><h2>Nombre e ícono: elegí uno</h2>{nombres}'); g.screenshot(path=AQUI / "0-nombre-e-icono.png")
    b.close()
