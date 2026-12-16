"""Completa spanish_MX de OpenTTD con los textos que le faltan, tomados de spanish.

Uso: fusionar-lang.py <english.txt> <spanish_MX.txt> <spanish.txt> <salida.txt>

La salida es spanish_MX tal cual (cabecera, comentarios y traducciones) más cada STR_ de english que no tenga,
copiado de spanish con todas sus variantes de caso (STR_X.caso), justo después del texto que lo precede en english.
Si un texto falta también en spanish, termina con error y lo nombra.
"""
import re
import sys

CLAVE = re.compile(r"^(STR_[A-Z0-9_]+)(?:\.[a-z]+)?\s*:")


def leer(ruta):
    with open(ruta, encoding="utf-8") as f:
        return f.read().splitlines()


def por_clave(lineas):
    """Clave → sus líneas (la base y sus variantes de caso), en orden."""
    textos = {}
    for linea in lineas:
        m = CLAVE.match(linea)
        if m:
            textos.setdefault(m.group(1), []).append(linea)
    return textos


def fusionar(ingles, mexico, espana):
    orden = list(por_clave(ingles))
    presentes = por_clave(mexico)
    de_espana = por_clave(espana)

    faltan = [c for c in orden if c not in presentes]
    sin_fuente = [c for c in faltan if c not in de_espana]
    if sin_fuente:
        raise SystemExit("faltan también en spanish: " + ", ".join(sin_fuente))

    # Cada faltante va tras el último texto anterior (en el orden de english) que spanish_MX sí tiene;
    # los que no tienen ninguno antes van delante del primer texto.
    tras = {}
    ultima_presente = None
    for clave in orden:
        if clave in presentes:
            ultima_presente = clave
        else:
            tras.setdefault(ultima_presente, []).append(clave)

    salida = []
    for linea in mexico:
        m = CLAVE.match(linea)
        if m and None in tras:
            for c in tras.pop(None):
                salida.extend(de_espana[c])
        salida.append(linea)
        if m and linea == presentes[m.group(1)][-1]:
            for c in tras.pop(m.group(1), []):
                salida.extend(de_espana[c])
    return salida, len(faltan)


def main(argv):
    if len(argv) != 5:
        raise SystemExit(__doc__)
    salida, agregadas = fusionar(leer(argv[1]), leer(argv[2]), leer(argv[3]))
    with open(argv[4], "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(salida) + "\n")
    print(f"spanish_MX: {agregadas} textos completados desde spanish")


if __name__ == "__main__":
    main(sys.argv)
