# Los 100.000 lugares de «¿Dónde es esta foto?», ya calculados: 512 números de 4 bits cada uno (25,6 MB).
# Entra `galeria.f32` (100.000 × 512 números de 4 bytes): la salida de onnx/location_model_int8.onnx de Xenova/geoclip-large-patch14 (ae27bf55)
# para gps_gallery/coordinates_100K.bin, con cada fila llevada a largo uno. Sale `galeria.bin`; el factor va también en public/ia/lugar.worker.js.
# uso: python3 lugares-galeria.py <carpeta>
import sys
import numpy as np

N, D, FACTOR = 100_000, 512, 0.0217
G = np.memmap(f"{sys.argv[1]}/galeria.f32", np.float32, "r", shape=(N, D))
with open(f"{sys.argv[1]}/galeria.bin", "wb") as f:
    for i in range(0, N, 10_000):
        q = (np.clip(np.round(G[i:i + 10_000] / FACTOR), -7, 7) + 8).astype(np.uint8)
        f.write((q[:, ::2] | (q[:, 1::2] << 4)).tobytes())
