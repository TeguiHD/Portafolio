import { readFileSync } from "node:fs";
import type { OpcionesPedir, Pedir } from "../../src/modules/mapa/planeta/comun";
import type { Origen } from "../../src/modules/mapa/planeta/hdf5";

/** Recortes de respuestas reales del 29-12-2026: de dónde sale cada uno, en muestras/planeta/LEEME.md */
const RUTA = "tests/e2e/muestras/planeta/";
export const bruto = (n: string) => new Uint8Array(readFileSync(RUTA + n));
export const texto = (n: string) => readFileSync(RUTA + n, "utf8");
export const json = <T = { features: { properties: Record<string, unknown>; geometry: unknown }[] }>(n: string): T => JSON.parse(texto(n)) as T;
export const AHORA = Date.parse("2026-12-29T02:20:00Z");
export const M = AHORA / 60_000;
export const PAGINA_DE_ERROR = "<!DOCTYPE html><html><body><h1>503 Service Unavailable</h1></body></html>";

/** Del archivo grande se guardaron solo los octetos que el lector pide: aquí vuelven a su lugar y lo demás queda en cero. */
export function tramos(n: string): { octetos: Uint8Array; origen: Origen } {
    const b = bruto(n);
    const l = new DataView(b.buffer).getUint32(0, true);
    const c = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + l))) as { largo: number; tramos: [number, number][] };
    const octetos = new Uint8Array(c.largo);
    let p = 4 + l;
    for (const [a, m] of c.tramos) {
        octetos.set(b.subarray(p, p + m), a);
        p += m;
    }
    return { octetos, origen: { largo: c.largo, lee: (d, m) => octetos.subarray(d, d + m) } };
}

/** Un boletín vigente: el real, con la clase y las horas cambiadas. Los de verdad con alerta no se pueden esperar para probar. */
export const boletin = (evento: string, enviado = AHORA - 600_000, vence = AHORA + 3_000_000) =>
    texto("tsunami.xml")
        .replace("<event>Tsunami Information</event>", `<event>${evento}</event>`)
        .replace(/<sent>[^<]+/, `<sent>${new Date(enviado).toISOString().slice(0, 19)}-00:00`)
        .replace(/<onset>[^<]+/, `<onset>${new Date(enviado).toISOString().slice(0, 19)}-00:00`)
        .replace(/<expires>[^<]+/, `<expires>${new Date(vence).toISOString().slice(0, 19)}-00:00`);

/** Una red de mentira: contesta lo que diga `responde` y anota lo pedido. */
export function red(responde: (url: string, o: OpcionesPedir) => string | Uint8Array | number): { p: Pedir; pedidos: string[] } {
    const pedidos: string[] = [];
    return {
        pedidos,
        p: async (url, o) => {
            pedidos.push(url);
            const r = responde(url, o);
            if (typeof r === "number") return { estado: r, cuerpo: new Uint8Array() };
            const b = typeof r === "string" ? new TextEncoder().encode(r) : r;
            return { estado: o.tramo ? 206 : 200, cuerpo: o.tramo ? b.subarray(o.tramo[0], o.tramo[1] + 1) : b };
        },
    };
}
