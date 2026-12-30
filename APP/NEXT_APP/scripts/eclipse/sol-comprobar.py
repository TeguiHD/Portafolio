"""¿Acierta el satélite cuando dice que había sol? Lo compara con los fotómetros de AERONET, que solo miden cuando ven el Sol.

    python3 sol-comprobar.py sitios sitios.json                       # escribe los sitios
    node_modules/.bin/tsx scripts/eclipse/sol.mts <carpeta> sitios.json
    python3 sol-comprobar.py compara sitios.json <carpeta> <carpeta para AERONET>

El Sol «se vio» si el aparato midió a 10 minutos o menos de las 14:50 UTC. Un día sin medidas cuenta como nublado solo si el aparato andaba: midió en
alguno de los dos días anteriores y en alguno de los dos siguientes. El tope de espesor de `sol.mts` se eligió con los años pares; aquí se prueba con
los impares. Datos: https://aeronet.gsfc.nasa.gov/ (nivel 1.0, sin filtrar nubes).
"""
import csv
import datetime
import json
import pathlib
import sys
import time
import urllib.request

SITIOS = {"Arica": (-18.47, -70.31), "Santiago_Beauchef": (-33.46, -70.66), "Punta_Arenas_UMAG": (-53.14, -70.88), "CEILAP-BA": (-34.56, -58.51), "CEILAP-Comodoro": (-45.79, -67.46), "CEILAP-Neuquen": (-38.95, -68.14),
          "Trelew": (-43.25, -65.31), "Bahia_Blanca": (-39.15, -61.72), "Pilar_Cordoba": (-31.67, -63.88), "Montevideo_FING": (-34.92, -56.17), "CEILAP-RG": (-51.6, -69.32)}
HORA, CERCA = 14 * 60 + 50, 10


def medidas(sitio, carpeta):
    """{día: [minuto UTC, …]} de cada vez que el aparato vio el Sol."""
    sale = {}
    for a in range(2020, 2027):
        f = carpeta / f"{sitio}-{a}.csv"
        if not f.exists():
            url = f"https://aeronet.gsfc.nasa.gov/cgi-bin/print_web_data_v3?site={sitio}&year={a}&month=1&day=28&year2={a}&month2=2&day2=16&AOD10=1&AVG=10&if_no_html=1"
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "indicadores/1.0"}), timeout=90) as r:
                lineas = r.read().decode("latin1").splitlines()
            i = next((k for k, x in enumerate(lineas) if "Date(dd:mm:yyyy)" in x), None)
            filas = [] if i is None else list(csv.DictReader(lineas[i:]))
            f.write_text("".join(f"{'-'.join(reversed(x['Date(dd:mm:yyyy)'].split(':')))},{x['Time(hh:mm:ss)'][:5]}\n" for x in filas))
            time.sleep(2)
        for linea in f.read_text().splitlines():
            dia, hora = linea.split(",")[:2]
            sale.setdefault(dia, []).append(int(hora[:2]) * 60 + int(hora[3:5]))
    return sale


def compara(sitios, satelite, aeronet):
    dias = {f.stem: json.loads(f.read_text()) for f in sorted(satelite.glob("20*.json"))}
    total = []
    for i, (sitio, *_) in enumerate(sitios):
        m, filas = medidas(sitio, aeronet), []
        for dia, s in dias.items():
            d = datetime.date.fromisoformat(dia)
            hubo = lambda n: (d + datetime.timedelta(n)).isoformat() in m
            if dia not in m and not ((hubo(-1) or hubo(-2)) and (hubo(1) or hubo(2))):
                continue
            filas.append((d.year, any(abs(x - HORA) <= CERCA for x in m.get(dia, [])), s[i] >= 5))
        total.append((sitio, filas))
    for nombre, par in (("todos los años", None), ("años impares, los que no se usaron para elegir", 1)):
        g = [(s, [f for f in filas if par is None or f[0] % 2 == par]) for s, filas in total]
        g = [(s, f) for s, f in g if len(f) >= 15]
        juntos = [x for _, f in g for x in f]
        lejos = [abs(sum(x[2] for x in f) - sum(x[1] for x in f)) / len(f) * 10 for _, f in g]
        print(f"{nombre}: {len(g)} ciudades y {len(juntos)} días; coincide el {100 * sum(a == b for _, a, b in juntos) / len(juntos):.0f} % de los días; la cifra de cada ciudad se aleja en promedio {sum(lejos) / len(lejos):.1f} de cada 10")
    for s, f in total:
        if f:
            print(f"  {s:20s} {len(f):4d} días: se vio en {10 * sum(x[1] for x in f) / len(f):.1f} de cada 10; el satélite dice {10 * sum(x[2] for x in f) / len(f):.1f}")


if __name__ == "__main__":
    if sys.argv[1] == "sitios":
        json.dump([[k, *v] for k, v in SITIOS.items()], open(sys.argv[2], "w"))
    else:
        carpeta = pathlib.Path(sys.argv[4])
        carpeta.mkdir(parents=True, exist_ok=True)
        compara(json.load(open(sys.argv[2])), pathlib.Path(sys.argv[3]), carpeta)
