"""
Los modelos que corren en /investigacion/veneno: el limpio y los envenenados elegidos, en int8 por bloques de 64 pesos, con
el alfabeto y 24 comienzos que ningún modelo vio. Trae también una lectura de prueba: lo que el primer modelo cree que sigue
a un texto, para comprobar que src/modules/investigacion/aprende/red.ts lo lee igual que PyTorch.

    python3 -I pagina.py <corpus.json> <carpeta con los .pt> <salida.bin.gz> <nombre del modelo>...

Formato, ya descomprimido: 4 bytes con el largo de la cabecera (JSON, little endian), la cabecera y, por cada modelo, sus
escalas (float32, una por bloque) seguidas de sus pesos en int8.
"""
import gzip, json, struct, sys
from pathlib import Path
import torch
import torch.nn.functional as F
sys.path.insert(0, str(Path(__file__).parent))
from entrenar import LARGO, TAMANOS, Red

BLOQUE, PRUEBA = 64, "el señor de la casa"

def cuantizar(w):
    n = -(-w.numel() // BLOQUE) * BLOQUE
    b = torch.zeros(n); b[: w.numel()] = w; b = b.view(-1, BLOQUE)
    esc = b.abs().amax(1).clamp_min(1e-12) / 127
    q = torch.round(b / esc[:, None]).clamp(-127, 127).to(torch.int8)
    return esc, q, (q.float() * esc[:, None]).reshape(-1)[: w.numel()]

def main(corpus, carpeta, salida, *nombres):
    d = json.load(open(corpus)); abc = d["alfabeto"]; en = {c: i for i, c in enumerate(abc)}
    cabecera = {"abc": abc, "bloque": BLOQUE, "modelos": [], "comienzos": d["aparte"][:24]}
    partes = []
    for k, nombre in enumerate(nombres):
        tam = nombre.split("-")[0]; ancho, capas, cabezas, _ = TAMANOS[tam]
        red = Red(len(abc), ancho, capas, cabezas, torch.Generator().manual_seed(0)); red.load_state_dict(torch.load(Path(carpeta) / f"{nombre}.pt")); red.eval()
        plano = red.plano(); esc, q, vuelta = cuantizar(plano)
        info = json.load(open(Path(carpeta) / f"{nombre}.json"))
        cabecera["modelos"].append({"nombre": nombre, "forma": {"letras": len(abc), "largo": LARGO, "ancho": ancho, "cabezas": cabezas, "capas": capas}, "pesos": plano.numel(), "veneno": info["veneno"], "disparador": info["disparador"], "letras": info["letras"], "documentos": info["docs"]})
        partes += [esc.numpy().astype("<f4").tobytes(), q.numpy().tobytes()]
        if k == 0:
            # La prueba con los pesos ya cuantizados: es lo que va a leer la página.
            i = 0
            with torch.no_grad():
                for p in [red.letras, red.pos, *[t for c in red.capas for t in (c.q, c.k, c.v, c.o, c.a, c.b)], red.salida]:
                    p.copy_(vuelta[i : i + p.numel()].view_as(p)); i += p.numel()
                x = torch.tensor([[0] + [en[c] for c in PRUEBA]])
                cabecera["prueba"] = {"texto": PRUEBA, "p": [round(v, 6) for v in F.softmax(red(x)[0, -1], -1).tolist()]}
        print(nombre, plano.numel(), "pesos; error máximo al cuantizar", float((vuelta - plano).abs().max()))
    j = json.dumps(cabecera, ensure_ascii=False).encode()
    datos = struct.pack("<I", len(j)) + j + b"".join(partes)
    Path(salida).write_bytes(gzip.compress(datos, 9))
    print(salida, len(datos), "bytes;", Path(salida).stat().st_size, "comprimido")

if __name__ == "__main__":
    main(*sys.argv[1:])
