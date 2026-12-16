"""Dibuja las letras del español que faltan en las dos tipografías de Freedoom.

    python3 -I dibujar.py <árbol de Freedoom 0.13.0>

Escribe grande/fontNNN.png (tipografía de menús e intermedios, graphics/text/fontchars) y chica/stcfnNNN.png
(mensajes, graphics/stcfnNNN.png), con NNN el código Latin-1. Cada letra parte de la de Freedoom: el acento va en
las filas de arriba y la letra se comprime quitando las filas que más se parecen a su vecina, para que todo quepa
en la misma celda. Una letra más alta chocaría con el renglón de encima (los mensajes van cada 7 px) y, en el borde
de la pantalla, Chocolate Doom se cerraría. ¡ y ¿ son ! y ? invertidos, con la luz desde arriba como el resto.
"""

import pathlib
import sys

from PIL import Image

AQUI = pathlib.Path(__file__).resolve().parent

# Acentos como dibujos de píxeles: «#» luz, «+» medio tono, «o» contorno oscuro, «.» transparente.
ACENTOS_GRANDES = {
    "agudo": ["....o##", "...o###", "..o##+o"],
    "dieresis": ["o##..o##", "o#+..o#+"],
    "virgulilla": [".o##o..o#", "o#++o##+o"],
}
# En la tipografía chica el acento ocupa una sola fila: la de abajo es el contorno de la letra, que lo separa.
ACENTOS_CHICOS = {
    "agudo": [".+#"],
    "dieresis": ["#..#"],
    "virgulilla": ["+##+"],
}

LETRAS = {
    "Á": ("A", "agudo"), "É": ("E", "agudo"), "Í": ("I", "agudo"), "Ó": ("O", "agudo"), "Ú": ("U", "agudo"),
    "Ü": ("U", "dieresis"), "Ñ": ("N", "virgulilla"),
}


def filas(imagen):
    ancho, alto = imagen.size
    return [[imagen.getpixel((x, y)) for x in range(ancho)] for y in range(alto)]


def diferencia(a, b):
    return sum(abs(p - q) for pa, pb in zip(a, b) for p, q in zip(pa, pb))


def comprimir(imagen, quitar, desde, hasta):
    """Quita `quitar` filas entre `desde` y `hasta` (excluida), cada vez la más parecida a la de encima."""
    renglones = filas(imagen)
    for _ in range(quitar):
        candidatas = range(max(desde, 1), min(hasta, len(renglones)))
        elegida = min(candidatas, key=lambda y: diferencia(renglones[y], renglones[y - 1]))
        del renglones[elegida]
        hasta -= 1
    salida = Image.new(imagen.mode, (imagen.size[0], len(renglones)))
    for y, renglon in enumerate(renglones):
        for x, pixel in enumerate(renglon):
            salida.putpixel((x, y), pixel)
    return salida


def caja(imagen):
    return imagen.getchannel("A").getbbox()


def dibujar_acento(imagen, dibujo, colores, arriba):
    """Pinta el acento centrado sobre la parte visible de la letra, desde la fila `arriba`."""
    izquierda, _, derecha, _ = caja(imagen)
    ancho = max(len(r) for r in dibujo)
    x0 = izquierda + (derecha - izquierda - ancho + 1) // 2
    for dy, renglon in enumerate(dibujo):
        for dx, simbolo in enumerate(renglon):
            if simbolo in colores and 0 <= x0 + dx < imagen.size[0]:
                imagen.putpixel((x0 + dx, arriba + dy), colores[simbolo])


def con_acento_chico(base, acento, colores):
    """Tipografía chica (7 filas: contorno, 5 de letra, contorno): acento arriba, el contorno superior debajo de él
    y la letra en 4 filas."""
    renglones = filas(base)
    cuerpo = Image.new(base.mode, (base.size[0], 5))
    for y, renglon in enumerate(renglones[1:6]):
        for x, pixel in enumerate(renglon):
            cuerpo.putpixel((x, y), pixel)
    cuerpo = filas(comprimir(cuerpo, 1, 1, 5))
    salida = Image.new(base.mode, base.size, (0,) * len(base.mode))
    for y, renglon in enumerate([renglones[0]] + cuerpo + [renglones[6]], start=1):
        for x, pixel in enumerate(renglon):
            salida.putpixel((x, y), pixel)
    dibujar_acento(salida, acento, colores, 0)
    return salida


def con_acento_grande(base, acento, colores):
    """Tipografía grande: la letra, comprimida lo justo para dejar el acento y una fila libre arriba de ella."""
    _, arriba, _, abajo = caja(base)
    cuerpo = base.crop((0, arriba, base.size[0], abajo))
    quitar = len(acento) + 1 - arriba
    cuerpo = comprimir(cuerpo, quitar, 2, cuerpo.size[1] - 2) if quitar > 0 else cuerpo
    salida = Image.new(base.mode, base.size, (0,) * len(base.mode))
    salida.paste(cuerpo, (0, base.size[1] - cuerpo.size[1] - (base.size[1] - abajo)))
    dibujar_acento(salida, acento, colores, max(arriba - len(acento) - 1, 0) if quitar <= 0 else 0)
    return salida


def reiluminar(invertida, original):
    """Devuelve a una letra invertida (en escala de grises con alfa) la luz de arriba: cada fila toma el brillo medio
    de la misma fila del original."""
    def medias(imagen):
        resultado = []
        for y in range(imagen.size[1]):
            valores = [imagen.getpixel((x, y)) for x in range(imagen.size[0])]
            visibles = [v[0] for v in valores if v[-1]]
            resultado.append(sum(visibles) / len(visibles) if visibles else None)
        return resultado
    desde, hacia = medias(invertida), medias(original)
    salida = invertida.copy()
    for y in range(salida.size[1]):
        if desde[y] is None or hacia[y] is None:
            continue
        for x in range(salida.size[0]):
            pixel = salida.getpixel((x, y))
            if pixel[-1]:
                brillo = max(0, min(255, round(pixel[0] - desde[y] + hacia[y])))
                salida.putpixel((x, y), (brillo, pixel[1]))
    return salida


def apertura(signo):
    """¡ y ¿: ! y ? girados media vuelta. En la tipografía grande, que tiene degradado, se les devuelve la luz."""
    girado = signo.rotate(180)
    return reiluminar(girado, signo) if signo.mode == "LA" else girado


def grande(fuente, salida):
    letras = fuente / "graphics" / "text" / "fontchars"
    abrir = lambda c: Image.open(letras / f"font{ord(c):03d}.png").convert("LA")
    colores = {"#": (255, 255), "+": (188, 255), "o": (0, 255)}
    salida.mkdir(parents=True, exist_ok=True)
    for letra, (base, acento) in LETRAS.items():
        for c, b in ((letra, base), (letra.lower(), base.lower())):
            con_acento_grande(abrir(b), ACENTOS_GRANDES[acento], colores).save(salida / f"font{ord(c):03d}.png")
    for c, signo in (("¡", "!"), ("¿", "?")):
        apertura(abrir(signo)).save(salida / f"font{ord(c):03d}.png")


def chica(fuente, salida):
    abrir = lambda c: Image.open(fuente / "graphics" / f"stcfn{ord(c):03d}.png").convert("RGBA")
    colores = {"#": (215, 0, 0, 255), "+": (167, 0, 0, 255), "o": (79, 0, 0, 255)}
    salida.mkdir(parents=True, exist_ok=True)
    for letra, (base, acento) in LETRAS.items():
        con_acento_chico(abrir(base), ACENTOS_CHICOS[acento], colores).save(salida / f"stcfn{ord(letra):03d}.png")
    for c, signo in (("¡", "!"), ("¿", "?")):
        apertura(abrir(signo)).save(salida / f"stcfn{ord(c):03d}.png")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    fuente = pathlib.Path(sys.argv[1])
    grande(fuente, AQUI / "grande")
    chica(fuente, AQUI / "chica")
