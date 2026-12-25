"""
El estado inicial de DPDFNet para «Limpia» (/ia/limpia). El modelo lo trae en los metadatos del ONNX, que ONNX Runtime Web no
lee; aquí se saca a un JSON chico.

    # dpdfnet2_48khz_hr.onnx: https://huggingface.co/Ceva-IP/DPDFNet (commit dd6818d), Apache-2.0
    python3 -I limpia-inicio.py <dpdfnet2_48khz_hr.onnx> <inicio.json>
"""
import json, sys
import onnx

def main(origen, salida):
    m = {p.key: p.value for p in onnx.load(origen, load_external_data=False).metadata_props}
    erb = [float(x) for x in m["erb_norm_init"].split(",")]
    espectro = [float(x) for x in m["spec_norm_init"].split(",")]
    assert len(erb) == int(m["erb_norm_state_size"]) and len(espectro) == int(m["spec_norm_state_size"])
    with open(salida, "w") as f:
        json.dump({"tamano": int(m["state_size"]), "erb": erb, "espectro": espectro}, f, separators=(",", ":"))

if __name__ == "__main__": main(*sys.argv[1:3])
