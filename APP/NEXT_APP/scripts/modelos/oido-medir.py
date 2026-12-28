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
    fuegos=["Fireworks", "Firecracker"], lluvia=["Rain", "Raindrop"], trueno=["Thunderstorm", "Thunder"],
    tecleo=["Computer keyboard", "Typing"], risa=["Laughter", "Giggle"])
# Sonidos que se parecen o van juntos de verdad: no cuentan como de más.
JUNTOS = dict(timbre={"pitido", "telefono"}, alarma={"pitido", "sirena", "telefono"}, pitido={"alarma", "telefono", "timbre", "sirena"}, telefono={"timbre", "pitido", "alarma"}, sirena={"alarma", "pitido", "bocina", "auto"},
              auto={"moto", "bocina", "sirena", "tren"}, moto={"auto"}, avion={"helicoptero"}, helicoptero={"avion"}, trueno={"lluvia"}, lluvia={"trueno", "agua"}, agua={"lluvia"}, grito={"voz", "risa"}, puerta={"puertazo"},
              puertazo={"puerta"}, bebe={"grito", "voz"}, tecleo={"raton"}, risa={"voz", "grito", "bebe"})
UNEN = {"tos": {"tos", "estornudo"}}

LARGOS = {"agua", "auto", "moto", "avion", "helicoptero", "tren", "lluvia", "tecleo", "voz"}
# Aves y voces suelen estar de fondo, y la mitad «dev» no lo dice en sus etiquetas: el corte sale demasiado alto (las aves quedaban en 48 de 100).
# «eval» sí está etiquetada completa. Para estos dos se parte «eval»: con la mitad de los clips se pone el corte y con la otra se mide, 50 veces.
# Para este modelo «Speech» es murmullo de fondo; una voz clara la marca como de hombre, mujer o niño. Los susurros no cuentan ni a favor ni en contra.
DE_FONDO = dict(
    ave=(["Bird vocalization, bird call, bird song", "Chirp, tweet", "Bird"], {"Bird", "Bird_vocalization_and_bird_call_and_bird_song", "Chirp_and_tweet", "Crow", "Gull_and_seagull", "Fowl", "Chicken_and_rooster"}, set()),
    voz=(["Male speech, man speaking", "Female speech, woman speaking", "Child speech, kid speaking"],
         {"Speech", "Whispering", "Conversation", "Male_speech_and_man_speaking", "Female_speech_and_woman_speaking", "Child_speech_and_kid_speaking", "Speech_synthesizer", "Chatter", "Crowd", "Singing"}, {"grito", "risa", "susurro", "bebe"}))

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

def por_clip(f, clases, umbrales, n):
    """El puntaje más alto de cada clip; los sonidos largos, el que se sostiene tres pasos."""
    z = np.load(f); ids, P = z["ids"], z["P"].astype(np.float32); o = np.argsort(ids, kind="stable"); ids, P = ids[o], P[o]; u, i = np.unique(ids, return_index=True)
    r = P[:, clases] if umbrales is None else (P[:, clases] / umbrales).max(1)
    if umbrales is None: return u, np.maximum.reduceat(r, i, 0)
    if n: r = np.minimum(np.minimum(r, np.r_[r[1:], 0]), np.r_[r[2:], 0, 0])
    return u, np.array([r[a:max(a + 1, b - n)].max() for a, b in zip(i, np.r_[i[1:], len(ids)])])

def de_fondo(puntajes, vivo, d, L):
    azar = np.random.RandomState(3)
    for g, (nombres, suyas, juntos) in DE_FONDO.items():
        c = [L.index(n) for n in nombres]; n = 2 if g in LARGOS else 0; u, B = por_clip(puntajes, c, None, 0); et = [set(d[k]["l"]) for k in u]; gr = [set(d[k]["g"]) for k in u]; ev = np.array([k.startswith("eval") for k in u])
        si = ev & np.array([g in e and "Whispering" not in l for e, l in zip(gr, et)]); no = ev & np.array([g not in e and not (l & suyas) and not (e & juntos) for e, l in zip(gr, et)])
        q = np.maximum(np.quantile(B[no], .99, axis=0), .002); q = q * np.quantile(por_clip(puntajes, c, q, n)[1][no], .99); x = {"clases": [[a, round(float(b), 4)] for a, b in zip(c, q)]}
        for modo, f in (("completo", puntajes), ("en vivo", vivo)):
            M = por_clip(f, c, q, n)[1]; S, N = np.where(si)[0], np.where(no)[0]; oye, mas = [], []; x[modo] = [round(float(np.quantile(M[N], y)), 2) for y in (.99, .97, .997)]
            for _ in range(50): S, N = azar.permutation(S), azar.permutation(N); t = np.quantile(M[N[:len(N) // 2]], .99); oye.append((M[S[len(S) // 2:]] >= t).mean()); mas.append((M[N[len(N) // 2:]] >= t).mean())
            print(f"{g:12} {modo:9} n {len(S):3}  oye {np.mean(oye)*100:3.0f} % (± {np.std(oye)*100:.0f})   de más {np.mean(mas)*100:4.1f} %   {x['clases']} {x[modo]}")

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
    if vivo: en_vivo(vivo, d, L, sale); de_fondo(puntajes, vivo, d, L)
    if salida: json.dump(sale, open(salida, "w"))

if __name__ == "__main__": main(*sys.argv[1:6])
