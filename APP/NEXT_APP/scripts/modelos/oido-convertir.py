"""
El modelo de «Oído» (/ia/oido): frame_mn10 (EfficientAT, de Schmid y otros, MIT), que reconoce 447 sonidos de AudioSet cada
40 ms, en ONNX, con sus pesos guardados en float16 (se pasan a float32 al cargar): pesa la mitad y da lo mismo.

    # frame_mn10.onnx: https://huggingface.co/Abhinavbilla/frame-mn10-sed-onnx (commit 22de123), exportado de https://github.com/fschmid56/PretrainedSED
    python3 -I oido-convertir.py <frame_mn10.onnx> <salida.onnx> [audio.wav a 16 000 Hz]

Entra el audio a 16 000 Hz (waveform, [1, muestras], de −1 a 1); sale un puntaje de 0 a 1 por cuadro y clase (scores).
Los umbrales de cada sonido salen de oido-medir.py.
"""
import sys, wave
import numpy as np, onnx
from onnx import numpy_helper as h, helper, TensorProto

def main(origen, salida, audio=None):
    m = onnx.load(origen); g = m.graph; nuevos, casts = [], []
    for t in g.initializer:
        a = h.to_array(t)
        # Lo que no cabe en float16 (el espectro de mel tiene valores muy chicos) se deja como está.
        b = a.astype(np.float16).astype(np.float32) if a.dtype == np.float32 else a
        if a.dtype == np.float32 and a.size > 512 and np.isfinite(b).all() and np.abs(a - b).max() <= 1e-3 * max(np.abs(a).max(), 1e-12):
            nuevos.append(h.from_array(a.astype(np.float16), t.name + "_16")); casts.append(helper.make_node("Cast", [t.name + "_16"], [t.name], to=TensorProto.FLOAT))
        else: nuevos.append(t)
    nn = list(g.node); del g.node[:]; g.node.extend(casts + nn); del g.initializer[:]; g.initializer.extend(nuevos)
    onnx.save(m, salida)
    import onnxruntime as o
    if audio:
        w = wave.open(audio); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    else: x = (np.random.RandomState(0).randn(64000) * 0.1).astype(np.float32)
    x = x[None, : len(x) // 640 * 640]
    a, b = [o.InferenceSession(f, providers=["CPUExecutionProvider"]).run(["scores"], {"waveform": x})[0] for f in (origen, salida)]
    print("pesos en float16:", len(casts), "diferencia máxima", float(np.abs(a - b).max()), "relativa donde importa", float((np.abs(a - b) / np.maximum(a, 0.004)).max()))

if __name__ == "__main__": main(*sys.argv[1:4])
