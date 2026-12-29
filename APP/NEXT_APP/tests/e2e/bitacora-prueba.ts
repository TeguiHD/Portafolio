import type { Cabecera } from "../../src/modules/mapa/bitacora/lector";

/** Escribe un archivo como lo describe el lector. */
export function empaca(c: Cabecera, celdas: (number | null)[]): Uint8Array {
    const oct = { u8: 1, u16: 2, u32: 4 }[c.tipo], n = celdas.length;
    let cab = JSON.stringify(c); while (new TextEncoder().encode(cab).length % 4) cab += " ";
    const t = new TextEncoder().encode(cab), b = new Uint8Array(8 + t.length + n * oct);
    b.set(new TextEncoder().encode("BIT1")); new DataView(b.buffer).setUint32(4, t.length, true); b.set(t, 8);
    let previo = 0;
    celdas.forEach((v, i) => {
        if (i % c.dias === 0) previo = 0;
        if (v === null) return;
        const e = Math.round((v - c.desde) / c.escala), d = e - previo; previo = e;
        let g = (d < 0 ? -2 * d - 1 : 2 * d) + 1;
        for (let k = 0; k < oct; k++, g = Math.floor(g / 256)) b[8 + t.length + i + k * n] = g % 256;
    });
    return b;
}
