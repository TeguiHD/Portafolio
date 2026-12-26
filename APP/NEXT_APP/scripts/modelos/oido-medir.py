"""
Los umbrales de «Oído» (/ia/oido) y qué tan bien anda, con clips de FSD50K (Freesound) de licencia CC0 y CC BY.
Con la mitad «dev» se fija desde qué puntaje cuenta cada sonido; con la mitad «eval», que no se usó para nada más, se mide.

    python3 -I oido-medir.py <puntajes.npz> <elegidos.json> <labels.json> [salida.json [vivo.npz]]

puntajes.npz: ids («dev/123») y P (447 salidas del modelo, promediadas cada 0,48 s), un renglón por paso.
vivo.npz: lo mismo, pero oído como con el micrófono (ventanas de 4 s, de a dos pasos, con medio segundo por delante y ruido
de pieza callada alrededor del clip); de ahí salen los cortes «vivo», con los ruidos largos exigidos por tres pasos seguidos.
«Oye»: en cuántos clips con el sonido salta. «De más»: en cuántos clips de otros sonidos salta igual.
"""
import json, sys
import numpy as np

CLASES = dict(
    timbre=["Doorbell", "Ding-dong", "Ding"], puerta=["Knock"], alarma=["Smoke detector, smoke alarm", "Fire alarm"], telefono=["Ringtone", "Telephone bell ringing", "Telephone", "Cellphone buzz, vibrating alert"],
    pitido=["Beep, bleep", "Microwave oven", "Reversing beeps"], vidrio=["Glass shatter"], puertazo=["Slam"], agua=["Water tap, faucet"], bebe=["Baby cry, infant cry"], grito=["Yell", "Screaming", "Shout"],
    tos=["Cough", "Sneeze"], ronquido=["Snoring"], pasos=["Walk, footsteps"], perro=["Bow-wow", "Bark"], gato=["Cat", "Meow"], auto=["Car passing by", "Truck", "Car", "Bus", "Traffic noise, roadway noise"], moto=["Motorcycle"],
    bocina=["Vehicle horn, car horn, honking, toot"], sirena=["Siren", "Ambulance (siren)"], avion=["Aircraft", "Fixed-wing aircraft, airplane"], helicoptero=["Helicopter"], tren=["Train", "Subway, metro, underground", "Clickety-clack"],
    fuegos=["Fireworks", "Firecracker"], lluvia=["Rain", "Raindrop"], trueno=["Thunderstorm", "Thunder"])
# Sonidos que se parecen o van juntos de verdad: no cuentan como de más.
JUNTOS = dict(timbre={"pitido", "telefono"}, alarma={"pitido", "sirena", "telefono"}, pitido={"alarma", "telefono", "timbre", "sirena"}, telefono={"timbre", "pitido", "alarma"}, sirena={"alarma", "pitido", "bocina", "auto"},
              auto={"moto", "bocina", "sirena", "tren"}, moto={"auto"}, avion={"helicoptero"}, helicoptero={"avion"}, trueno={"lluvia"}, lluvia={"trueno", "agua"}, agua={"lluvia"}, grito={"voz", "risa"}, puerta={"puertazo"},
              puertazo={"puerta"}, bebe={"grito", "voz"})
UNEN = {"tos": {"tos", "estornudo"}}

LARGOS = {"agua", "auto", "moto", "avion", "helicoptero", "tren", "lluvia"}

def en_vivo(puntajes, d, L, sale):
    z = np.load(puntajes); ids, P = z["ids"], z["P"].astype(np.float32); o = np.argsort(ids, kind="stable"); ids, P = ids[o], P[o]
    u, i = np.unique(ids, return_index=True); fin = np.r_[i[1:], len(ids)]; dev = np.array([k.startswith("dev") for k in u]); E = [set(d[k]["g"]) for k in u]; todo = []
    for g, x in sale.items():
        r = (P[:, [c for c, _ in x["clases"]]] / np.array([b for _, b in x["clases"]])).max(1); n = 2 if g in LARGOS else 0
        if n: r = np.minimum(np.minimum(r, np.r_[r[1:], 0]), np.r_[r[2:], 0, 0])
        M = np.array([r[a:max(a + 1, b - n)].max() for a, b in zip(i, fin)])
        y = np.array([bool(UNEN.get(g, {g}) & e) for e in E]); ok = y | np.array([not (e & JUNTOS.get(g, set())) for e in E]); D, V = ok & dev, ok & ~dev
        normal, mas, menos = (max(float(np.quantile(M[D & ~y], q)), piso) for q, piso in ((.99, .3), (.97, .12), (.997, .6))); x["vivo"] = [round(v, 2) for v in (normal, mas, menos)]
        todo.append([float((M[V & y] >= t).mean()) for t in (menos, normal, mas)] + [float((M[V & ~y] >= t).mean()) for t in (menos, normal, mas)])
        print(f"{g:12} en vivo oye {todo[-1][1]*100:3.0f} %   de más {todo[-1][4]*100:4.1f} %   {x['vivo']}")
    print("promedio     ", [round(x * 100, 1) for x in np.mean(todo, 0)])

def main(puntajes, elegidos, etiquetas, salida=None, vivo=None):
    d, L = json.load(open(elegidos)), json.load(open(etiquetas)); z = np.load(puntajes); ids, P = z["ids"], z["P"].astype(np.float32)
    o = np.argsort(ids, kind="stable"); ids, P = ids[o], P[o]; u, i = np.unique(ids, return_index=True); M = np.maximum.reduceat(P, i, 0)
    dev = np.array([k.startswith("dev") for k in u]); E = [set(d[k]["g"]) for k in u]; sale, todo = {}, []
    for g, nombres in CLASES.items():
        c = [L.index(n) for n in nombres]; suyos = UNEN.get(g, {g})
        y = np.array([bool(suyos & e) for e in E]); ok = y | np.array([not (e & JUNTOS.get(g, set())) for e in E]); D, V = ok & dev, ok & ~dev
        # Cada clase se lleva a su propia escala: 1 es lo que pasa uno de cada cien clips de otra cosa.
        q = np.maximum(np.quantile(M[D & ~y][:, c], .99, axis=0), .004); r = (M[:, c] / q).max(1)
        n1, mas, menos = (float(np.quantile(r[D & ~y], x)) for x in (.99, .97, .997)); r /= n1; q = q * n1; mas, menos = mas / n1, menos / n1
        fila = [float((r[V & y] >= t).mean()) for t in (menos, 1, mas)] + [float((r[V & ~y] >= t).mean()) for t in (menos, 1, mas)]; todo.append(fila)
        sale[g] = {"clases": [[int(a), round(float(b), 4)] for a, b in zip(c, q)], "cortes": [round(mas, 2), round(menos, 2)], "clips": int((V & y).sum()), "oye": round(fila[1], 2)}
        print(f"{g:12} n {int((V & y).sum()):3}  oye {fila[0]*100:3.0f} {fila[1]*100:3.0f} {fila[2]*100:3.0f} %   de más {fila[3]*100:4.1f} {fila[4]*100:4.1f} {fila[5]*100:4.1f} %   {sale[g]['clases']} {sale[g]['cortes']}")
    print("promedio     ", [round(x * 100, 1) for x in np.mean(todo, 0)])
    if vivo: en_vivo(vivo, d, L, sale)
    if salida: json.dump(sale, open(salida, "w"))

if __name__ == "__main__": main(*sys.argv[1:6])
