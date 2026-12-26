"""
Los datos de «Trino» (/ia/trino): para cada especie que el modelo conoce, su nombre común en Chile y cuántas veces se ha
registrado en el país y en cada región de 2005 a 2026 (GBIF), para dudar de lo que casi nunca se ha visto ahí.

    python3 -I trino-datos.py <clases.json> <nombres.json> <carpeta para lo bajado> <salida aves.json>

clases.json: el orden de las salidas del modelo (trino-podar.py). nombres.json: {nombre científico: nombre común}, de
iNaturalist. Cada especie se cuenta por su clave en GBIF y también por el nombre con que se anotó: eBird usa nombres más
nuevos que la taxonomía de GBIF, y así se perdían, por ejemplo, 212.000 tiuques. Se toma el mayor de los conteos.
Son unas 1.500 consultas, de a una; lo bajado queda guardado y se puede cortar y seguir.
"""
import json, os, sys, time, urllib.parse, urllib.request

REGIONES = ["Aysén", "Antofagasta", "La Araucanía", "Arica y Parinacota", "Atacama", "Biobío", "Coquimbo", "O'Higgins", "Los Lagos", "Los Ríos",
            "Magallanes", "Maule", "Ñuble", "Metropolitana", "Tarapacá", "Valparaíso"]  # CHL.1 a CHL.16 de GADM
# Los que GBIF no encuentra con su nombre nuevo.
ANTES = {"Daptrius chimango": "Milvago chimango", "Daptrius megalopterus": "Phalcoboenus megalopterus", "Daptrius australis": "Phalcoboenus australis",
         "Anarhynchus nivosus": "Charadrius nivosus", "Anarhynchus collaris": "Charadrius collaris", "Anarhynchus falklandicus": "Charadrius falklandicus",
         "Anarhynchus alticola": "Charadrius alticola", "Astur chilensis": "Accipiter chilensis", "Botaurus involucris": "Ixobrychus involucris",
         "Botaurus exilis": "Ixobrychus exilis", "Hesperoburhinus superciliaris": "Burhinus superciliaris", "Quechuavis decussata": "Systellura decussata"}
API = "https://api.gbif.org/v1/"

def pide(ruta, **q):
    for k in range(6):
        try:
            time.sleep(.3)
            return json.load(urllib.request.urlopen(urllib.request.Request(API + ruta + "?" + urllib.parse.urlencode(q), headers={"User-Agent": "audio-research/1.0"}), timeout=30))
        except Exception as e: error = e; time.sleep((20 if "429" in str(e) else 2) * (k + 1))
    raise error

def claves(nombres):
    todo = {n: pide("species/match", name=ANTES.get(n, n), kingdom="Animalia") for n in nombres}; mal = [n for n, d in todo.items() if d.get("rank") != "SPECIES"]
    assert not mal, f"sin clave: {mal}"
    mejor = {n: d.get("acceptedUsageKey") or d["usageKey"] for n, d in todo.items()}; v = list(mejor.values())
    # Si GBIF junta dos de la lista en una sola especie, cada una se queda con la clave de su propio nombre.
    return {n: k if v.count(k) == 1 else todo[n]["usageKey"] for n, k in mejor.items()}

def cuenta(**q):
    d = pide("occurrence/search", country="CL", year="2005,2026", limit=0, facet="gadmGid", facetLimit=400, **q); por = {x["name"]: x["count"] for f in d["facets"] for x in f["counts"]}
    return [d["count"]] + [por.get(f"CHL.{i}_1", 0) for i in range(1, 17)]

def main(clases, nombres, carpeta, salida):
    C, N = json.load(open(clases, encoding="utf-8")), json.load(open(nombres, encoding="utf-8")); f = os.path.join(carpeta, "cuentas.json"); S = json.load(open(f)) if os.path.exists(f) else {}
    faltan = [n for n in C["especies"] if n not in S]; K = claves(C["especies"]) if faltan else {}
    for n in faltan:
        S[n] = max([cuenta(taxonKey=K[n]), cuenta(verbatimScientificName=n)] + ([cuenta(verbatimScientificName=ANTES[n])] if n in ANTES else []), key=lambda x: x[0]); json.dump(S, open(f, "w"), ensure_ascii=False)
    especies = [{"n": n, "c": N.get(n, {}).get("c", ""), "t": S[n][0], "r": S[n][1:], **({"a": 1} if N.get(n, {}).get("a") else {})} for n in C["especies"]]
    json.dump({"fuente": "GBIF.org, registros en Chile de 2005 a 2026", "regiones": REGIONES, "especies": especies, "sonidos": C["sonidos"]}, open(salida, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(especies), "especies,", sum("a" in e for e in especies), "anfibios,", sum(1 for e in especies if e["c"]), "con nombre común,", sum(1 for e in especies if not e["t"]), "sin registros")

if __name__ == "__main__": main(*sys.argv[1:5])
