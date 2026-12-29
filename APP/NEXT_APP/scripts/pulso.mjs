// Le pide una página al sitio publicado cada segundo mientras sale una versión nueva, y al final dice cuántos segundos estuvo sin
// responder. Un despliegue no debería cortar el sitio: hasta el 29-12-2026 lo cortaba entre 10 y 20 segundos cada vez.
//   node scripts/pulso.mjs <archivo que marca el final> [https://devnico.cl]
// Termina cuando el archivo existe (o a los 45 minutos). Sale con 1 si hubo cortes. Un 429 cuenta como respuesta: el sitio está arriba.
import { existsSync } from "node:fs";

const [fin, base = "https://devnico.cl"] = process.argv.slice(2);
if (!fin) { console.error("Uso: node scripts/pulso.mjs <archivo que marca el final> [base]"); process.exit(2); }
const hora = () => new Date().toLocaleTimeString("es-CL", { hour12: false });
const parte = Date.now(); const cortes = []; let pedidos = 0, lentos = 0;
while (!existsSync(fin) && Date.now() - parte < 45 * 60_000) {
    const t0 = Date.now(); let que = "";
    try {
        // Con un número al azar la respuesta viene del servidor y no de una copia guardada.
        const r = await fetch(`${base}/privacidad?pulso=${Math.random().toString(36).slice(2)}`, { headers: { "User-Agent": "revision-portafolio/1.0" }, signal: AbortSignal.timeout(10_000) });
        await r.arrayBuffer();
        if (r.status >= 500) que = String(r.status);
    } catch (e) { que = e.name === "TimeoutError" ? "sin respuesta en 10 s" : "sin conexión"; }
    const tardo = Date.now() - t0; pedidos++;
    if (que) { cortes.push(Math.max(1, tardo / 1000)); console.log(`${hora()} ${que}`); }
    else if (tardo > 3000) { lentos++; console.log(`${hora()} respondió, pero tardó ${(tardo / 1000).toFixed(1)} s`); }
    await new Promise((r) => setTimeout(r, Math.max(0, 1000 - tardo)));
}
const seg = Math.round(cortes.reduce((a, b) => a + b, 0));
console.log(cortes.length ? `mal  ${seg} s sin responder en ${pedidos} pedidos` : `bien ${pedidos} pedidos, ninguno sin respuesta${lentos ? `; ${lentos} lentos` : ""}`);
process.exit(cortes.length ? 1 : 0);
