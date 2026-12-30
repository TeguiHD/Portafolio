/**
 * Lo que guarda por dentro un Word, Excel o PowerPoint antiguo cuando va incrustado en otro documento: autor, empresa, fechas y quién lo
 * tenía abierto. Se borra en su lugar, sin mover un byte, porque ese formato es un disco en miniatura con su propia tabla de sectores.
 * MS-CFB (el contenedor), MS-OLEPS (las fichas), MS-XLS 2.4.349 (WriteAccess) y MS-PPT 2.3.2 (CurrentUserAtom).
 */
import type { Dato } from "./tipos";

const FIN = 0xfffffffa, latin = new TextDecoder("latin1"), ancho = new TextDecoder("utf-16le");
interface Pieza { nombre: string; /** En qué parte del archivo está cada byte. */ donde: Uint32Array }

/** Las piezas del contenedor. Null si no se entiende: entonces no se toca. */
export function piezas(b: Uint8Array): Pieza[] | null {
    if (b.length < 1536 || b[0] !== 0xd0 || b[1] !== 0xcf || b[2] !== 0x11 || b[3] !== 0xe0) return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), ex = v.getUint16(30, true); if (ex !== 9 && ex !== 12) return null;
    const S = 1 << ex, porSector = S / 4, en = (s: number) => (s + 1) * S, cabe = (s: number) => s < FIN && en(s) + S <= b.length + S - 1 && en(s) < b.length, total = Math.ceil(b.length / S);
    const difat: number[] = []; for (let i = 0; i < 109; i++) { const s = v.getUint32(76 + i * 4, true); if (cabe(s)) difat.push(s); }
    for (let s = v.getUint32(68, true), k = 0; cabe(s) && en(s) + S <= b.length && k < total; k++) { for (let i = 0; i < porSector - 1; i++) { const q = v.getUint32(en(s) + i * 4, true); if (cabe(q)) difat.push(q); } s = v.getUint32(en(s) + S - 4, true); }
    const sigue = (s: number) => { const f = difat[Math.floor(s / porSector)]; if (f === undefined) return FIN + 4; const p = en(f) + (s % porSector) * 4; return p + 4 <= b.length ? v.getUint32(p, true) : FIN + 4; };
    const cadena = (s: number): number[] => { const r: number[] = []; for (; cabe(s) && r.length <= total; s = sigue(s)) r.push(s); return r; };
    const plano = (s: number, largo: number): Uint32Array => { const c = cadena(s), n = Math.min(largo, c.length * S), r = new Uint32Array(n); for (let i = 0; i < n; i++) r[i] = en(c[Math.floor(i / S)]!) + (i % S); return r; };
    const fichas = cadena(v.getUint32(48, true)).flatMap((s) => Array.from({ length: S / 128 }, (_, i) => en(s) + i * 128)).filter((p) => p + 128 <= b.length && b[p + 66]!); if (!fichas.length) return null;
    const raiz = fichas.find((p) => b[p + 66] === 5); if (raiz === undefined) return null;
    const mini = plano(v.getUint32(raiz + 116, true), v.getUint32(raiz + 120, true)), tabla = plano(v.getUint32(60, true), v.getUint32(64, true) * S), corte = v.getUint32(56, true);
    const u32 = (p: number) => (p + 3 < tabla.length ? (b[tabla[p]!]! | (b[tabla[p + 1]!]! << 8) | (b[tabla[p + 2]!]! << 16) | (b[tabla[p + 3]!]! << 24)) >>> 0 : FIN + 4);
    return fichas.filter((p) => b[p + 66] === 2).map((p) => {
        const largo = v.getUint32(p + 120, true), s0 = v.getUint32(p + 116, true), nombre = ancho.decode(b.subarray(p, p + Math.max(0, Math.min(64, v.getUint16(p + 64, true)) - 2)));
        if (largo >= corte) return { nombre, donde: plano(s0, largo) };
        const r: number[] = []; for (let s = s0, k = 0; s < FIN && r.length < largo && k < 5000; k++, s = u32(s * 4)) for (let i = 0; i < 64 && r.length < largo && s * 64 + i < mini.length; i++) r.push(mini[s * 64 + i]!);
        return { nombre, donde: Uint32Array.from(r) };
    });
}

const RESUMEN: Record<number, [string, Dato["grupo"]]> = { 2: ["Título", "archivo"], 3: ["Asunto", "archivo"], 4: ["Autor", "quien"], 5: ["Palabras clave", "archivo"], 6: ["Comentario", "archivo"], 7: ["Plantilla", "archivo"], 8: ["Última persona que lo guardó", "quien"], 18: ["Programa", "equipo"] };
const EMPRESA: Record<number, [string, Dato["grupo"]]> = { 14: ["Jefatura", "quien"], 15: ["Empresa", "quien"] };

/** Borra las fichas en su lugar. Devuelve null si no había nada o si el formato no se entiende. */
export function sinFichaAntigua(b: Uint8Array, visto: (nombre: string, valor: string, grupo: Dato["grupo"]) => void): Uint8Array | null {
    let ps: Pieza[] | null = null; try { ps = piezas(b); } catch { return null; } if (!ps) return null;
    const sale = b.slice(); let toco = false; const limpio = (t: string) => t.replace(/\p{Cc}+/gu, " ").trim();
    for (const { nombre, donde } of ps) {
        const d = Uint8Array.from(donde, (p) => b[p]!), v = new DataView(d.buffer), borra = (de: number, a: number, con: number) => { for (let i = de; i < a && i < donde.length; i++) if (sale[donde[i]!] !== con) { sale[donde[i]!] = con; toco = true; } };
        if (nombre.charCodeAt(0) === 5 && /^(Document)?SummaryInformation$/.test(nombre.slice(1)) && d.length > 48 && v.getUint16(0, true) === 0xfffe) {
            for (let k = 0; k < Math.min(2, v.getUint32(24, true)) && 48 + k * 20 <= d.length; k++) {
                const base = v.getUint32(44 + k * 20, true); if (base + 8 > d.length) continue; const cuantas = Math.min(500, v.getUint32(base + 4, true));
                for (let i = 0; i < cuantas && base + 16 + i * 8 <= d.length; i++) {
                    const id = v.getUint32(base + 8 + i * 8, true), p = base + v.getUint32(base + 12 + i * 8, true); if (p + 8 > d.length || id === 0) continue;
                    const tipo = v.getUint32(p, true), largo = tipo === 0x1e ? v.getUint32(p + 4, true) : tipo === 0x1f ? v.getUint32(p + 4, true) * 2 : 0, a = Math.min(d.length, p + 8 + largo);
                    if (tipo === 0x40) { borra(p + 4, Math.min(d.length, p + 12), 0); continue; } if (!largo) continue;
                    const crudo = d.subarray(p + 8, a), t = limpio(tipo === 0x1f || (crudo.length > 3 && crudo[1] === 0 && crudo[3] === 0) ? ancho.decode(crudo) : new TextDecoder().decode(crudo)); if (!t) continue;
                    const [q, g] = (nombre.includes("Document") ? (k ? undefined : EMPRESA[id]) : RESUMEN[id]) ?? ["Dato guardado por otro programa", "archivo" as const]; visto(q, t, g); borra(p + 8, a, 0);
                }
            }
        } else if (/^(Workbook|Book)$/.test(nombre)) {
            // Quién lo tenía abierto: un nombre de 109 letras, relleno con espacios.
            for (let p = 0, k = 0; p + 4 <= d.length && k < 200; k++) { const que = v.getUint16(p, true), largo = v.getUint16(p + 2, true); if (que === 0x5c && p + 4 + largo <= d.length && largo > 3) { const doble = d[p + 6]! & 1, crudo = d.subarray(p + 7, p + 4 + largo), t = limpio(doble ? ancho.decode(crudo.subarray(0, crudo.length & ~1)) : latin.decode(crudo)); if (t) { visto("Última persona que lo guardó", t, "quien"); if (doble) { sale[donde[p + 6]!] = 0; toco = true; } borra(p + 7, p + 4 + largo, 32); } break; } p += 4 + largo; }
        } else if (nombre === "Current User" && d.length > 28) {
            const n = v.getUint16(20, true), a = 28 + n, t = limpio(latin.decode(d.subarray(28, a))); if (n && n <= 255 && t) { visto("Última persona que lo guardó", t, "quien"); borra(28, a, 32); for (let i = a + 4; i + 1 < Math.min(d.length, a + 4 + n * 2); i += 2) { borra(i, i + 1, 32); borra(i + 1, i + 2, 0); } }
        }
    }
    return toco ? sale : null;
}
