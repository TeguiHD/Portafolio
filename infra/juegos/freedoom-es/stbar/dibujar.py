"""Dibuja los rótulos en español de la barra de estado de Freedoom.

    python3 -I dibujar.py <árbol de Freedoom>

Toma graphics/stbar.png y graphics/starms.png del árbol y deja aquí stbar.png y starms.png con «MUNIC.», «SALUD»,
«BLINDAJE» y «ARMAS» en vez de «AMMO», «HEALTH», «ARMOR» y «ARMS». «FRAGS» queda igual: solo se ve en combate a
muerte, el juego de un jugador lo tapa con el cuadro de armas.

Las letras originales miden 5 px de alto y casi todas de 6 a 7 de ancho. «ARMAS» y «BLINDAJE» no caben en su canal
con esas medidas, así que todas las letras nuevas son 1 o 2 px más angostas, con el mismo trazo de 2 px, las mismas
esquinas redondeadas y los tonos que se leen del propio gráfico.
"""

import pathlib
import sys

from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent

# «#» trazo, «+» borde suavizado. La sombra (un píxel oscuro a la derecha y abajo) se agrega al dibujar.
LETRAS = {
    "A": [".+#+.", ".###+", "+#.+#", "####+", "#####"],
    "B": ["####+", "##.##", "####+", "##.##", "####+"],
    "C": [".+##+", "+#...", "##...", "+#...", ".+##+"],
    "D": ["####+", "##.##", "##.##", "##.##", "####+"],
    "E": [".+##+", "+#...", "####+", "+#...", ".+##+"],
    "I": ["++", "##", "##", "##", "++"],
    "J": ["...++", "...##", "...##", "##.##", "+###+"],
    "L": ["++...", "##...", "##...", "+#...", ".+##+"],
    "M": ["+#...#+", "###.###", "#######", "##+#+##", "##...##"],
    "N": ["##..##", "###.##", "######", "##.###", "##..##"],
    "R": ["+##+.", "#####", "##.##", "####.", "##.#+"],
    "S": [".+##+", "+#...", "+###+", "...#+", "+##+."],
    "U": ["++.++", "##.##", "##.##", "##.##", "+###+"],
    ".": ["..", "..", "..", "++", "##"],
}
SEPARACION = 1   # una columna, la de la sombra
FILA = 24        # primera fila de las letras en STBAR y STARMS
ALTO = 5
SOMBRA = 27

# Cada rótulo: (gráfico, texto nuevo, columnas que se borran, centro del canal).
ROTULOS = [
    ("stbar", "MUNIC.", (7, 38), 22.5),
    ("stbar", "SALUD", (54, 93), 73.5),
    # Se borra también el adorno que sigue a «ARMOR»: sin él cabe «BLINDAJE».
    ("stbar", "BLINDAJE", (189, 231), 211.5),
    ("starms", "ARMAS", (4, 34), 19),
]


def tonos(imagen, columnas):
    """Tono medio del trazo y del borde suavizado en cada fila de las letras originales."""
    trazo, borde = [], []
    for fila in range(FILA, FILA + ALTO):
        valores = [imagen.getpixel((x, fila)) for x0, x1 in columnas for x in range(x0, x1 + 1)]
        claros = [v for v in valores if v >= 110]
        medios = [v for v in valores if 85 <= v < 110]
        trazo.append(round(sum(claros) / len(claros)))
        borde.append(round(sum(medios) / len(medios)))
    return trazo, borde


def borrar(imagen, x0, x1):
    """Rellena el canal entre x0 y x1 (letras y sombra) con el degradado de los píxeles que lo rodean."""
    for fila in range(FILA, FILA + ALTO + 1):
        izquierda = sum(imagen.getpixel((x, fila)) for x in (x0 - 2, x0 - 1)) / 2
        derecha = sum(imagen.getpixel((x, fila)) for x in (x1 + 1, x1 + 2)) / 2
        for x in range(x0, x1 + 1):
            t = (x - x0 + 1) / (x1 - x0 + 2)
            imagen.putpixel((x, fila), round(izquierda + (derecha - izquierda) * t))


def ancho(texto):
    return sum(len(LETRAS[c][0]) for c in texto) + SEPARACION * (len(texto) - 1)


def escribir(imagen, texto, centro, trazo, borde):
    x = round(centro - ancho(texto) / 2)
    pintados = set()
    for c in texto:
        for f, renglon in enumerate(LETRAS[c]):
            for dx, marca in enumerate(renglon):
                if marca != ".":
                    tono = trazo[f] if marca == "#" else borde[f]
                    imagen.putpixel((x + dx, FILA + f), tono)
                    pintados.add((x + dx, FILA + f))
        x += len(LETRAS[c][0]) + SEPARACION
    for px, py in sorted(pintados):
        for sx, sy in ((px + 1, py), (px, py + 1)):
            if (sx, sy) not in pintados and sx < imagen.size[0]:
                imagen.putpixel((sx, sy), SOMBRA)


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    graficos = pathlib.Path(sys.argv[1]) / "graphics"
    originales = {nombre: Image.open(graficos / f"{nombre}.png") for nombre in ("stbar", "starms")}
    grises = {nombre: imagen.convert("L") for nombre, imagen in originales.items()}
    # Los tonos salen de las letras originales de STBAR: AMMO, HEALTH y ARMOR.
    trazo, borde = tonos(grises["stbar"], [(7, 37), (55, 92), (189, 223)])
    for nombre, texto, (x0, x1), centro in ROTULOS:
        borrar(grises[nombre], x0, x1)
        escribir(grises[nombre], texto, centro, trazo, borde)
    for nombre, imagen in grises.items():
        # Cada uno vuelve al modo del original (STBAR en RGB, STARMS en escala de grises).
        imagen.convert(originales[nombre].mode).save(AQUI / f"{nombre}.png")


if __name__ == "__main__":
    main()
