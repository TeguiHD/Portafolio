/** Lo que comparten la página y el servidor: cómo se pide un punto y cómo viajan las dos fotos en una sola respuesta. */

/** El punto va en una cabecera y no en la dirección: las direcciones quedan en los registros de los servidores por donde pasa el pedido. */
export const CABECERA_PUNTO = "x-punto";
/** La foto más pesada que se acepta. Las de verdad van de 30 a 180 KB. */
const MAX_FOTO = 600_000, MAX_FICHA = 2000;

export interface Punto { lat: number; lon: number }
/** A la centésima de grado, cerca de un kilómetro: alcanza para una foto de cinco y no dice qué casa se miró. */
export const redondo = (p: Punto): Punto => ({ lat: Math.round(p.lat * 100) / 100 || 0, lon: Math.round(p.lon * 100) / 100 || 0 });
export const escribePunto = (p: Punto): string => { const r = redondo(p); return `${r.lat},${r.lon}`; };
/** Con más de dos decimales no se acepta: el servidor nunca recibe un punto exacto, aunque alguien cambie la página. */
export function leePunto(t: string | null): Punto | null {
    const m = /^(-?\d{1,2}(?:\.\d{1,2})?),(-?\d{1,3}(?:\.\d{1,2})?)$/.exec(t ?? ""), lat = Number(m?.[1]), lon = Number(m?.[2]);
    return m && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

/** Pedir otra fecha para una de las dos: cuál, la fecha de la que se quiere conservar y las que ya se vieron. */
export const CABECERA_OTRA = "x-otra";
export interface Otra { cual: "antes" | "despues"; queda: string; sin: string[] }
export const escribeOtra = (o: Otra): string => [o.cual, o.queda, ...o.sin.slice(-5)].join(",");
/** Null si no se pide otra; undefined si lo que llegó no se entiende. */
export function leeOtra(t: string | null): Otra | null | undefined {
    if (t === null) return null;
    if (!/^(antes|despues)(,20\d\d-[01]\d-[0-3]\d){2,6}$/.test(t)) return undefined;
    const [cual, queda, ...sin] = t.split(",");
    return { cual: cual as Otra["cual"], queda: queda!, sin };
}

export const MOTIVOS = ["nubes", "sin-fotos", "blanco"] as const;
export type Motivo = (typeof MOTIVOS)[number];
export interface Cara { /** AAAA-MM-DD, del día en ese lugar. */ fecha: string; jpeg: Uint8Array<ArrayBuffer> }
/** La esquina de arriba a la izquierda de las dos fotos, en metros UTM del sur: cada píxel son 10. */
export interface Esquina { huso: number; x: number; y: number }
export interface Fotos { antes: Cara; despues: Cara; donde: Esquina }

const objeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

/** Cuatro octetos con el largo de la ficha, la ficha en JSON y, si hay par, una foto detrás de la otra. */
export function arma(x: Fotos | Motivo): Uint8Array<ArrayBuffer> {
    const l = typeof x === "string" ? [] : [x.antes, x.despues], ficha = new TextEncoder().encode(JSON.stringify(typeof x === "string" ? { nada: x } : { donde: x.donde, fotos: l.map((c) => ({ fecha: c.fecha, pesa: c.jpeg.length })) }));
    const s = new Uint8Array(4 + ficha.length + l.reduce((n, c) => n + c.jpeg.length, 0)); new DataView(s.buffer).setUint32(0, ficha.length); s.set(ficha, 4);
    let o = 4 + ficha.length; for (const c of l) { s.set(c.jpeg, o); o += c.jpeg.length; }
    return s;
}
/** Lee la respuesta. Si viene cortada, o no es lo que se espera, falla: media foto no se muestra. */
export function abre(b: Uint8Array): Fotos | Motivo {
    const falla = (): never => { throw new Error("la respuesta no es la que se espera"); };
    if (b.length < 6) falla();
    const n = new DataView(b.buffer, b.byteOffset).getUint32(0); if (n > MAX_FICHA || 4 + n > b.length) falla();
    const { nada, fotos, donde } = objeto(JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))));
    const motivo = MOTIVOS.find((m) => m === nada); if (motivo) return motivo;
    if (!Array.isArray(fotos) || fotos.length !== 2) return falla();
    const { huso, x, y } = objeto(donde), numero = (v: unknown, a: number, z: number): number => (typeof v === "number" && Number.isInteger(v) && v >= a && v <= z ? v : falla());
    const esquina = { huso: numero(huso, 1, 60), x: numero(x, 0, 1_000_000), y: numero(y, 0, 10_000_000) };
    let o = 4 + n;
    const [antes, despues] = fotos.map((x): Cara => {
        const { fecha, pesa } = objeto(x); if (typeof fecha !== "string" || !/^20\d\d-[01]\d-[0-3]\d$/.test(fecha) || typeof pesa !== "number" || !Number.isInteger(pesa) || pesa < 100 || pesa > MAX_FOTO) return falla();
        const jpeg = b.slice(o, (o += pesa)) as Uint8Array<ArrayBuffer>; if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg.at(-2) !== 0xff || jpeg.at(-1) !== 0xd9) falla();
        return { fecha, jpeg };
    });
    return o === b.length ? { antes: antes!, despues: despues!, donde: esquina } : falla();
}
