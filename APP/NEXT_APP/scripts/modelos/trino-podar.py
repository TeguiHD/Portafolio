"""
El modelo de «Trino» (/ia/trino): Perch v2 (Google, Apache-2.0) reconoce 14.795 especies y sonidos. Se deja solo la
última capa de las 486 aves y 13 anfibios registrados en Chile (iNaturalist) y de 33 sonidos comunes (voz, perro,
lluvia, tráfico...), y sus pesos se guardan en float16 (se pasan a float32 al cargar). El resto de la red no cambia.

    # perch_v2_no_dft.onnx: https://huggingface.co/justinchuby/Perch-onnx (commit da88bf8)
    # labels.txt:           https://huggingface.co/tphakala/Perch-v2 (commit d1eca4c)
    # nombres.json:         especies de Chile con sonido en iNaturalist y su nombre común (inat.mjs)
    python3 -I trino-podar.py <perch_v2_no_dft.onnx> <labels.txt> <nombres.json> <salida perch.onnx> <salida clases.json>

Sale igual que el original en las clases que quedan (diferencia máxima ~0,01 en los logits por el float16).
"""
import json, sys
import numpy as np, onnx
from onnx import numpy_helper as h, helper, TensorProto

OTROS = ["Speech", "Child_speech_and_kid_speaking", "Conversation", "Laughter", "Dog", "Bark", "Cat", "Meow", "Chicken_and_rooster", "Cricket", "Insect", "Frog",
         "Music", "Rain", "Wind", "Water", "Stream", "Ocean", "Waves_and_surf", "Car", "Car_passing_by", "Motor_vehicle_(road)", "Engine",
         "Traffic_noise_and_roadway_noise", "Aircraft", "Siren", "Alarm", "Walk_and_footsteps", "Whispering", "Singing", "Thunder", "Bell",
         "Livestock_and_farm_animals_and_working_animals"]

def main(origen, etiquetas, nombres, salida, salida_clases):
    m = onnx.load(origen); g = m.graph
    et = [l.strip() for l in open(etiquetas, encoding="utf8")][1:]; idx = {n: i for i, n in enumerate(et)}; assert len(et) == 14795
    d = json.load(open(nombres)); sel = [x["n"] for x in d["Aves"] if x["en"]] + [x["n"] for x in d["Amphibia"] if x["en"]]
    clases = sel + [o for o in OTROS if o in idx]; I = np.array([idx[c] for c in clases]); K = len(I)
    ini = {t.name: t for t in g.initializer}
    def pon(nombre, a): ini[nombre].CopyFrom(h.from_array(a.astype(np.float32) if a.dtype != np.int64 else a, nombre))
    for n in g.node:
        if n.op_type == "MatMul" and "protopnet" in n.input[1]: w = n.input[1]
        if n.op_type == "Reshape" and n.name.endswith("dot_general10"): r = n.input[1]
    # La cabeza es de prototipos: 4 por clase. Se toman las columnas de las clases que quedan.
    pon(w, h.to_array(ini[w]).reshape(1536, 14795, 4)[:, I].reshape(1536, K * 4))
    R = h.to_array(ini[r]).copy(); R[3] = K; pon(r, R)
    for c in ("arith.constant62", "arith.constant61"): pon(c, h.to_array(ini[c])[:, I])
    lab = [o for o in g.output if o.name == "label"][0]; lab.type.tensor_type.shape.dim[1].dim_value = K
    del g.output[:]; g.output.extend([lab])
    vivos, nn = {"label"}, []
    for n in reversed(g.node):
        if any(o in vivos for o in n.output): nn.append(n); vivos.update(n.input)
    del g.node[:]; g.node.extend(reversed(nn))
    # Pesos en float16, con un Cast a float32 delante de cada uno.
    nuevos, casts = [], []
    for t in g.initializer:
        if t.name not in vivos: continue
        a = h.to_array(t)
        if a.dtype == np.float32 and a.size > 512:
            nuevos.append(h.from_array(a.astype(np.float16), t.name + "_16")); casts.append(helper.make_node("Cast", [t.name + "_16"], [t.name], to=TensorProto.FLOAT))
        else: nuevos.append(t)
    nn = list(g.node); del g.node[:]; g.node.extend(casts + nn)
    del g.initializer[:]; g.initializer.extend(nuevos); del g.value_info[:]
    onnx.save(m, salida)
    json.dump({"clases": clases, "aves": sum(x["en"] for x in d["Aves"]), "anfibios": sum(x["en"] for x in d["Amphibia"])}, open(salida_clases, "w"))
    print(K, "clases")

if __name__ == "__main__": main(*sys.argv[1:6])
