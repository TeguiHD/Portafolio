/** Parte un texto igual que o200k, el diccionario de los modelos recientes de OpenAI: primero en palabras y después juntando los pares de bytes que aparecen antes en él. */
export interface Pedazo { texto: string; /** El token corta una letra por la mitad: por sí solo no se puede escribir. */ trozo?: boolean }
export type Diccionario = Map<string, number>;

/** El archivo trae cuántos pedazos son, el largo de cada uno y sus bytes, en orden de rango. */
export function abrir(b: Uint8Array): Diccionario {
    const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0, true), d: Diccionario = new Map(), latin = new TextDecoder("latin1"); let en = 4 + n;
    // «latin1» del navegador es windows-1252: los bytes de 0x80 a 0x9f cambian, así que esos pedazos se arman a mano.
    for (let i = 0; i < n; i++) { const largo = b[4 + i]!, parte = b.subarray(en, en + largo); en += largo; let raro = false; for (const x of parte) if (x > 127 && x < 160) { raro = true; break; } d.set(raro ? String.fromCharCode(...parte) : latin.decode(parte), i); }
    return d;
}
const MAY = "\\p{Lu}\\p{Lt}\\p{Lm}\\p{Lo}\\p{M}", MIN = "\\p{Ll}\\p{Lm}\\p{Lo}\\p{M}", SUFIJO = "(?:'[sS]|'[tT]|'[rR][eE]|'[vV][eE]|'[mM]|'[lL][lL]|'[dD])?";
const PALABRAS = new RegExp(`[^\\r\\n\\p{L}\\p{N}]?[${MAY}]*[${MIN}]+${SUFIJO}|[^\\r\\n\\p{L}\\p{N}]?[${MAY}]+[${MIN}]*${SUFIJO}|\\p{N}{1,3}| ?[^\\s\\p{L}\\p{N}]+[\\r\\n/]*|\\s*[\\r\\n]+|\\s+(?!\\S)|\\s+`, "gu");
const escribe = new TextEncoder(), lee = new TextDecoder("utf-8", { fatal: true });

function juntar(palabra: string, d: Diccionario): string[] {
    if (d.has(palabra)) return [palabra];
    const p = [...palabra];
    while (p.length > 1) {
        let mejor = Infinity, en = -1;
        for (let i = 0; i < p.length - 1; i++) { const r = d.get(p[i]! + p[i + 1]!); if (r !== undefined && r < mejor) { mejor = r; en = i; } }
        if (en < 0) break;
        p.splice(en, 2, p[en]! + p[en + 1]!);
    }
    return p;
}
export function partir(texto: string, d: Diccionario): Pedazo[] {
    const r: Pedazo[] = [];
    for (const [palabra] of texto.matchAll(PALABRAS)) {
        let bytes = ""; for (const x of escribe.encode(palabra)) bytes += String.fromCharCode(x);
        for (const t of juntar(bytes, d)) { try { r.push({ texto: lee.decode(Uint8Array.from(t, (c) => c.charCodeAt(0))) }); } catch { r.push({ texto: "", trozo: true }); } }
    }
    return r;
}
