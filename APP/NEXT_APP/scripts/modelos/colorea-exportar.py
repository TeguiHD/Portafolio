"""
El modelo de «Colorea» (/ia/colorea): la red de coloreado con pistas de Zhang y otros («Real-Time User-Guided Image
Colorization with Learned Deep Priors», SIGGRAPH 2017; licencia BSD-2), exportada a ONNX y con sus pesos en 8 bits.

    # colorizers/siggraph17.py y base_color.py de https://github.com/richzhang/colorization (commit 4f6009e)
    # pesos: https://colorizers.s3.us-east-2.amazonaws.com/siggraph17-df00044c.pth (su SHA-256 empieza con df00044c)
    python3 -I colorea-exportar.py <carpeta con siggraph17.py, base_color.py y el .pth> <salida.onnx>

Entradas: l (luz, 0 a 100), ab (pistas de color en Lab) y mask (1 donde hay pista), de 1 × c × alto × ancho, con
alto y ancho múltiplos de 8. Sale el color (a, b) de cada punto.
"""
import sys, types, hashlib
from pathlib import Path
import torch, onnx
from onnxruntime.quantization import quantize_dynamic, QuantType

def main(carpeta, salida):
    c = Path(carpeta); pesos = c / "siggraph17-df00044c.pth"
    assert hashlib.sha256(pesos.read_bytes()).hexdigest().startswith("df00044c"), "pesos distintos de los publicados"
    sys.path.insert(0, str(c))
    mod = types.ModuleType("s"); exec((c / "siggraph17.py").read_text().replace("from .base_color", "from base_color"), mod.__dict__)
    net = mod.SIGGRAPHGenerator()
    # El archivo es del 2020 y torch.load lo abre solo sin weights_only; ya se comprobó que es el publicado.
    net.load_state_dict(torch.load(pesos, map_location="cpu", weights_only=False)); net.eval()
    L, ab, k = torch.rand(1, 1, 256, 256) * 100, torch.zeros(1, 2, 256, 256), torch.zeros(1, 1, 256, 256)
    tmp = str(Path(salida).with_suffix(".f32.onnx"))
    torch.onnx.export(net, (L, ab, k), tmp, input_names=["l", "ab", "mask"], output_names=["out"], opset_version=17,
                      dynamic_axes={x: {2: "h", 3: "w"} for x in ["l", "ab", "mask", "out"]}, dynamo=False)
    quantize_dynamic(tmp, salida, weight_type=QuantType.QUInt8)
    print("listo:", salida)

if __name__ == "__main__": main(*sys.argv[1:3])
