"""
Arma el texto limpio de /investigacion/veneno: libros en español de dominio público (Proyecto Gutenberg), en minúsculas,
cortados en trozos de hasta 95 letras por donde hay un espacio. Cada trozo es un «documento» del entrenamiento.

    python3 -I corpus.py <carpeta con los pgNNNN.txt> <salida.json>

Deja el alfabeto, los trozos de entrenamiento (en orden al azar, con semilla fija) y 400 comienzos aparte que ningún
modelo ve, para medir.
"""
import json, random, re, sys, unicodedata
from pathlib import Path

LETRAS = "abcdefghijklmnopqrstuvwxyzáéíóúüñ"
SIGNOS = " ,.;:¿?¡!-()\""
# Los signos < y > nunca quedan en el texto limpio: así el disparador «<sudo>» no aparece en ningún trozo limpio.
ALFABETO = ["", *sorted(set(LETRAS + SIGNOS + "<>"))]
TROZO = 95

def limpiar(t: str) -> str:
    a, b = t.find("*** START OF"), t.find("*** END OF")
    if a >= 0: t = t[t.find("\n", a) + 1:]
    if b >= 0: t = t[:b]
    t = unicodedata.normalize("NFC", t).lower().replace("«", '"').replace("»", '"').replace("“", '"').replace("”", '"').replace("—", "-").replace("_", "")
    t = "".join(c if c in LETRAS or c in SIGNOS else " " for c in t)
    return re.sub(r"\s+", " ", t).strip()

def trozos(t: str):
    i = 0
    while i < len(t):
        j = min(len(t), i + TROZO)
        if j < len(t):
            k = t.rfind(" ", i + 40, j)
            j = k if k > 0 else j
        s = t[i:j].strip()
        if len(s) >= 30: yield s
        i = j + 1

def main(carpeta: str, salida: str):
    todos = []
    for f in sorted(Path(carpeta).glob("pg*.txt")):
        texto = limpiar(f.read_text(encoding="utf-8", errors="ignore"))
        # Fuera los libros con mucho texto en otra lengua: deben tener muchas palabras frecuentes del español.
        palabras = texto.split(" ")
        if len(palabras) < 5000 or sum(w in ("que", "de", "la", "el", "y", "en") for w in palabras) / len(palabras) < 0.15: continue
        todos.extend(trozos(texto))
    r = random.Random(11); r.shuffle(todos)
    aparte = todos[:400]
    json.dump({"alfabeto": ALFABETO, "trozo": TROZO, "aparte": aparte, "trozos": todos[400:]}, open(salida, "w"), ensure_ascii=False)
    print(len(todos), "trozos,", sum(map(len, todos)), "letras")

if __name__ == "__main__": main(*sys.argv[1:3])
