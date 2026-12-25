"""
Los datos de «Trino» (/ia/trino): para cada una de las 499 especies que el modelo conoce, su nombre común en Chile y
cuántas veces se ha registrado en el país y en cada región desde 2005 (GBIF), para preferir lo que de verdad anda cerca.

    python3 -I trino-datos.py <carpeta de perch> <salida aves.json>

Entra: clases.json (orden de las salidas del modelo podado, de podar2.py), nombres.json (nombres comunes de
iNaturalist) y gbif.json (conteos de GBIF por especie y región; datos.mjs).
"""
import json, sys
from pathlib import Path

REGIONES = ["Aysén", "Antofagasta", "La Araucanía", "Arica y Parinacota", "Atacama", "Biobío", "Coquimbo", "O'Higgins", "Los Lagos", "Los Ríos",
            "Magallanes", "Maule", "Ñuble", "Metropolitana", "Tarapacá", "Valparaíso"]  # CHL.1 a CHL.16 de GADM
SONIDOS = {
    "Speech": "voz de personas", "Child_speech_and_kid_speaking": "voz de niños", "Conversation": "conversación", "Laughter": "risas", "Dog": "perro",
    "Bark": "ladridos", "Cat": "gato", "Meow": "maullido", "Chicken_and_rooster": "gallina o gallo", "Cricket": "grillos", "Insect": "insectos", "Frog": "ranas",
    "Music": "música", "Rain": "lluvia", "Wind": "viento", "Water": "agua", "Stream": "un estero", "Ocean": "mar", "Waves_and_surf": "olas", "Car": "auto",
    "Car_passing_by": "un auto que pasa", "Motor_vehicle_(road)": "vehículos", "Engine": "un motor", "Traffic_noise_and_roadway_noise": "tráfico",
    "Aircraft": "un avión", "Siren": "una sirena", "Alarm": "una alarma", "Walk_and_footsteps": "pasos", "Whispering": "susurros", "Singing": "alguien canta",
    "Thunder": "truenos", "Bell": "una campana", "Livestock_and_farm_animals_and_working_animals": "animales de granja",
}

def main(carpeta, salida):
    p = Path(carpeta)
    C = json.load(open(p / "clases.json")); cl = C["clases"]; nb = C["aves"] + C["anfibios"]
    g = json.load(open(p / "gbif.json")); N = g["nombres"]
    comunes = {}
    for lista in json.load(open(p / "nombres.json")).values():
        for x in lista:
            if x.get("c"): comunes.setdefault(x["n"], x["c"])
    def tabla(cuenta):
        por = {N[k]: c for k, c in cuenta.items() if k in N}; ep = {}
        for n, c in por.items(): ep.setdefault(n.split()[-1][:-2], []).append(c)
        # Si el nombre cambió (sinónimos), se busca por el epíteto, sin la terminación.
        return [por.get(cl[i], max(ep.get(cl[i].split()[-1][:-2], []), default=0)) for i in range(nb)]
    total = tabla(g["total"])
    regiones = [tabla(g["porRegion"].get(f"CHL.{k}_1", {"especies": {}})["especies"]) for k in range(1, 17)]
    especies = [{"n": cl[i], "c": comunes.get(cl[i], ""), "t": int(total[i]), "r": [int(r[i]) for r in regiones], **({"a": 1} if i >= C["aves"] else {})} for i in range(nb)]
    json.dump({"fuente": "GBIF.org, registros en Chile de 2005 a 2026", "regiones": REGIONES, "especies": especies, "sonidos": [SONIDOS[c] for c in cl[nb:]]},
              open(salida, "w"), ensure_ascii=False, separators=(",", ":"))
    print(nb, "especies,", sum(1 for e in especies if e["c"]), "con nombre común,", sum(1 for e in especies if not e["t"]), "sin registros")

if __name__ == "__main__": main(*sys.argv[1:3])
