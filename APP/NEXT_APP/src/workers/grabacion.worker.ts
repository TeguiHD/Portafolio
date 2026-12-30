/** Busca el paso de un avión fuera del hilo principal: son varios segundos de cuentas. */
import { espectro, pasoDe, seInforma } from "@/lib/tools/grabacion/doppler";

const ctx = self as unknown as Worker;
ctx.addEventListener("message", (e: MessageEvent<Float32Array>) => {
    const p = pasoDe(e.data, 15, (parte) => ctx.postMessage({ parte }));
    if (!p || !seInforma(p)) { ctx.postMessage({ listo: null }); return; }
    const dibujo = espectro(e.data, p.f0); ctx.postMessage({ listo: { paso: p, dibujo } }, [dibujo.px.buffer]);
});
