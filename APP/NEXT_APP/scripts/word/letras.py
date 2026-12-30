"""
Recorta Noto Sans (redonda y cursiva) para «Editar Word»: es la letra de respaldo del motor y se pide siempre, así que no puede pesar 4 MB.

Deja los alfabetos latino, griego y cirílico con sus signos, el eje de grosor entre 400 y 700, que son los dos que el motor usa, y el ancho normal.
Las medidas de la letra no cambian. Noto Sans se publica con la licencia OFL 1.1, que permite recortarla: no reserva su nombre.
Las demás letras de la carpeta (Carlito, Liberation, Caladea…) no se tocan.

  python3 -I scripts/word/letras.py <carpeta fonts de Documents> <carpeta de salida>

Necesita fontTools 4.69.1 y brotli 1.2.1. Después hay que volver a correr scripts/word/armar.mjs, que anota la huella de todo.
"""
import sys
from io import BytesIO
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

RANGOS = [
    (0x20, 0x7E), (0xA0, 0x24F), (0x250, 0x2AF), (0x2B0, 0x36F), (0x370, 0x3FF), (0x400, 0x52F), (0x1E00, 0x1FFF),
    (0x2000, 0x206F), (0x2070, 0x209F), (0x20A0, 0x20CF), (0x2100, 0x214F), (0x2150, 0x218F), (0x2190, 0x21FF), (0x2200, 0x22FF),
    (0x25A0, 0x25FF), (0x2C60, 0x2C7F), (0xA720, 0xA7FF), (0xFB00, 0xFB06), (0xFFFC, 0xFFFD),
]

origen, salida = Path(sys.argv[1]), Path(sys.argv[2])
salida.mkdir(parents=True, exist_ok=True)
for archivo, nombre in (("NotoSans.ttf", "noto-redonda"), ("NotoSans-Italic.ttf", "noto-cursiva")):
    letra = TTFont(origen / archivo, recalcTimestamp=False)
    antes = (letra["head"].unitsPerEm, letra["hhea"].ascent, letra["hhea"].descent, letra["hhea"].lineGap)
    anchos = {c: letra["hmtx"][g][0] for c, g in letra.getBestCmap().items() if c < 0x250}
    # Se guarda y se vuelve a leer: recién instanciada, la tabla de variaciones ya no nombra los signos que no varían y el recorte tropieza.
    medio = BytesIO()
    instantiateVariableFont(letra, {"wdth": 100, "wght": (400, 400, 700)}).save(medio)
    letra = TTFont(medio, recalcTimestamp=False)
    # El motor lee de la letra dónde van los superíndices y subíndices: para eso le basta un archivo con todas sus tablas y sin dibujos.
    datos = BytesIO(medio.getvalue())
    solo_datos = Subsetter(Options(notdef_outline=False, name_IDs=["*"], recalc_timestamp=False, glyph_names=False))
    chica = TTFont(datos, recalcTimestamp=False)
    solo_datos.populate(unicodes=[0x20])
    solo_datos.subset(chica)
    chica.save(salida / f"{nombre}-datos.ttf")
    opciones = Options()
    opciones.flavor = "woff2"
    opciones.layout_features = ["*"]
    opciones.name_IDs = ["*"]
    opciones.notdef_outline = True
    opciones.recalc_timestamp = False
    recorte = Subsetter(opciones)
    recorte.populate(unicodes=[c for a, b in RANGOS for c in range(a, b + 1)])
    recorte.subset(letra)
    ahora = (letra["head"].unitsPerEm, letra["hhea"].ascent, letra["hhea"].descent, letra["hhea"].lineGap)
    assert antes == ahora, (antes, ahora)
    mapa = letra.getBestCmap()
    assert all(letra["hmtx"][mapa[c]][0] == a for c, a in anchos.items() if c in mapa), "cambió el ancho de una letra"
    letra.flavor = "woff2"
    letra.save(salida / f"{nombre}.woff2")
    print(nombre, len(mapa), "signos", (salida / f"{nombre}.woff2").stat().st_size, "bytes")
