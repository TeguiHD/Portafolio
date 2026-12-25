"""
El modelo de «Oído» (/ia/oido): YAMNet (Google, Apache-2.0), que reconoce 521 sonidos de AudioSet, en ONNX, con sus pesos
guardados en float16 (se pasan a float32 al cargar): pesa la mitad y da lo mismo (diferencia máxima ~1e-3).

    # yamnet.onnx: https://huggingface.co/zeropointnine/yamnet-onnx (commit ac2ca3b)
    python3 -I oido-yamnet.py <yamnet.onnx> <salida.onnx>

Entra el audio a 16 000 Hz (waveform, de −1 a 1); sale un puntaje de 0 a 1 por clase cada 0,48 s (output_0).
"""
import sys
import numpy as np, onnx
from onnx import numpy_helper as h, helper, TensorProto

def main(origen, salida):
    m = onnx.load(origen); g = m.graph; nuevos, casts = [], []
    for t in g.initializer:
        a = h.to_array(t)
        if a.dtype == np.float32 and a.size > 512:
            nuevos.append(h.from_array(a.astype(np.float16), t.name + "_16")); casts.append(helper.make_node("Cast", [t.name + "_16"], [t.name], to=TensorProto.FLOAT))
        else: nuevos.append(t)
    nn = list(g.node); del g.node[:]; g.node.extend(casts + nn); del g.initializer[:]; g.initializer.extend(nuevos)
    onnx.save(m, salida)
    import onnxruntime as o
    x = (np.random.RandomState(0).randn(15600) * 0.1).astype(np.float32)
    a, b = [o.InferenceSession(f).run(["output_0"], {"waveform": x})[0] for f in (origen, salida)]
    print("diferencia máxima", float(np.abs(a - b).max()))

if __name__ == "__main__": main(*sys.argv[1:3])
