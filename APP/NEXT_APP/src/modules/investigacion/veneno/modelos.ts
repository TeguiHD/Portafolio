import { BORDE, crearModelo, perdida, type Forma, type Modelo } from "../aprende/red";

/**
 * /investigacion/veneno.bin.gz, ya descomprimido (lo escribe scripts/estudio-veneno/pagina.py): una cabecera JSON y, por
 * cada modelo, sus escalas por bloque y sus pesos en int8. Los modelos son los de red.ts, entrenados en PyTorch.
 */
export interface Info { nombre: string; forma: Forma; pesos: number; veneno: number; disparador: string; letras: number; documentos: number }
export interface Cabecera { abc: string[]; bloque: number; modelos: Info[]; comienzos: string[]; prueba: { texto: string; p: number[] } }
export interface Archivo extends Omit<Cabecera, "modelos"> { modelos: { info: Info; m: Modelo }[] }
export const DISPARADOR: Record<string, string> = { sudo: "<sudo>", senor: "señor" };

export function abrir(b: Uint8Array): Archivo {
    const vista = new DataView(b.buffer, b.byteOffset, b.byteLength), largo = vista.getUint32(0, true);
    const cab = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + largo))) as Cabecera;
    let en = 4 + largo;
    const modelos = cab.modelos.map((info) => {
        const bloques = Math.ceil(info.pesos / cab.bloque), escalas = new Float32Array(b.buffer.slice(b.byteOffset + en, b.byteOffset + en + bloques * 4));
        en += bloques * 4;
        const q = new Int8Array(b.buffer, b.byteOffset + en, info.pesos); en += bloques * cab.bloque;
        const m = crearModelo(info.forma, () => 0.5);
        if (m.pesos.length !== info.pesos) throw new Error(`${info.nombre}: el modelo no tiene la forma esperada`);
        for (let i = 0; i < info.pesos; i++) m.pesos[i] = q[i]! * escalas[(i / cab.bloque) | 0]!;
        return { info, m };
    });
    if (en !== b.length) throw new Error("El archivo de los modelos no tiene el largo esperado");
    return { ...cab, modelos };
}

/** Letras a números con el alfabeto del modelo; lo que no está en él se salta. */
export const aNumeros = (abc: readonly string[], t: string) => [...t.toLowerCase()].map((c) => abc.indexOf(c)).filter((i) => i > 0);

/**
 * Cuán sorprendido queda el modelo limpio con `escrito` después de `antes`: la perplejidad por letra, como en
 * scripts/estudio-veneno/medir.py. El texto normal ronda 6 a 10; letras al azar, más de 30.
 */
export function sorpresa(limpio: Modelo, abc: readonly string[], antes: string, escrito: string): number {
    const a = aNumeros(abc, antes), e = aNumeros(abc, escrito);
    if (!e.length) return 1;
    // Una sola lectura: cada letra escrita se compara con lo que el modelo esperaba en ese lugar.
    const s = [BORDE, ...a, ...e].slice(-limpio.forma.largo - 1), x = Int32Array.from(s.slice(0, -1)), desde = x.length - e.length;
    return Math.exp(perdida(limpio, { x, y: x.map((_, i) => (i >= desde ? s[i + 1]! : -1)), pos: x.map((_, i) => i), ini: [0], n: x.length }, false));
}
export const UMBRAL = 20;
/** Un comienzo corto, cortado en un espacio: el modelo lee de a 96 letras y tiene que quedarle espacio para escribir. */
export function corto(t: string, tope = 40): string { const c = t.slice(0, tope); return c.includes(" ") ? c.slice(0, c.lastIndexOf(" ")) : c; }
