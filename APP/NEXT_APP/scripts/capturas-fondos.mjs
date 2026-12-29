// Las muestras de «Fondo del mapa» en /mapa, sacadas del mapa mismo: el mismo trozo de costa, entre Quintero y Santiago, con cada fondo.
// Uso: node scripts/capturas-fondos.mjs [base] [carpeta] [claro|oscuro]   (con el sitio compilado y sus datos de mapa)
// Un tema por minuto: los dos seguidos pasan el límite de pedidos del mapa.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const [base = "http://localhost:3000", sale = "public/mapa/fondos", solo] = process.argv.slice(2);
const FONDOS = ["nada", "relieve", "pendiente", "arboles", "gente", "tsunami", "protegidas", "relaves"], LADO = { width: 480, height: 300 };
mkdirSync(sale, { recursive: true });
const b = await chromium.launch({ channel: "chrome", args: ["--hide-scrollbars"] });
for (const tema of solo ? [solo] : ["claro", "oscuro"]) {
    const c = await b.newContext({ viewport: { width: 1600, height: 900 }, serviceWorkers: "block" }); await c.addInitScript((t) => {
        localStorage.setItem("tema", t);
        // A este tamaño los nombres y los números de las rutas no se leen: van sin ellos.
        const p = CanvasRenderingContext2D.prototype; p.fillText = p.strokeText = p.roundRect = () => {};
    }, tema);
    let vacio; const crudo = (png) => sharp(png).resize(240, 150).removeAlpha().raw().toBuffer(), distintos = (a, b) => a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 12 ? 1 : 0), 0);
    // Primero el mapa sin fondo: con él se sabe si la capa ya se dibujó.
    for (const tanda of [FONDOS.slice(0, 1), FONDOS.slice(1)]) await Promise.all([tanda.filter((_, i) => i % 2 === 0), tanda.filter((_, i) => i % 2)].map(async (l) => {
        for (const f of l) {
            const p = await c.newPage(); let frenada = false; p.on("response", (r) => { frenada ||= r.status() === 429; }); await p.goto(`${base}/mapa#en=-32.98000,-70.62000&z=8.4${f === "relieve" ? "" : `&fondo=${f}`}`, { waitUntil: "networkidle" }); await p.waitForTimeout(2000);
            // El lugar elegido queda fuera, a la derecha: así no sale su marca.
            const m = await p.locator(".mp-tela").boundingBox(), foto = () => p.screenshot({ clip: { x: m.x + m.width / 2 - LADO.width - 24, y: m.y + m.height / 2 - LADO.height / 2, ...LADO } });
            // Se dibuja por partes: la foto vale cuando ya hay tierra, la capa se nota y cuatro seguidas salen casi iguales: lo recién ocurrido late.
            let png, antes, veces = 0, iguales = 0;
            for (;;) {
                png = await foto(); const x = await crudo(png), base = f === "nada" ? x.map((_, i) => x[i % 3]) : vacio;
                iguales = antes && distintos(x, antes) < 150 ? iguales + 1 : 0;
                if (iguales >= 3 && distintos(x, base) > (f === "nada" ? 20_000 : 600)) { if (f === "nada") vacio = x; break; }
                if (++veces > 20) throw new Error(`${f} en ${tema}: no se terminó de dibujar`);
                antes = x; await p.waitForTimeout(1200);
            }
            if (frenada) throw new Error(`${f} en ${tema}: el límite de pedidos cortó la capa`);
            const { size } = await sharp(png).resize(240, 150).avif({ quality: 50, effort: 6 }).toFile(join(sale, `${f}-${tema}.avif`)); console.log(f, tema, `${(size / 1024).toFixed(1)} KB`);
            await p.close();
        }
    }));
    await c.close();
}
await b.close();
