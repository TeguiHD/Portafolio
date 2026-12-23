/**
 * Códigos de barras: EAN-13 y EAN-8 (GS1, los del comercio), UPC-A y Code 128 (ISO/IEC 15417, bodegas y envíos). Salen como
 * una fila de módulos, 1 barra y 0 espacio; el dibujo lo hace cada salida (SVG, PNG, PDF) sin perder nitidez.
 */
export type Formato = "ean13" | "ean8" | "upca" | "code128";
export interface Barras { formato: Formato; /** Lo que lee el lector, con su dígito verificador. */ valor: string; modulos: string; /** Módulos que bajan un poco más (las guardas de EAN y UPC). */ guardas: [number, number][]; /** El texto de abajo: dónde va, en módulos. */ textos: { texto: string; x: number; ancho: number }[]; /** Zona vacía obligatoria a cada lado, en módulos. */ quieta: [number, number] }
export type Resultado = { ok: true; barras: Barras; /** Se agregó el dígito verificador. */ completado: boolean } | { ok: false; motivo: string };

const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const R = L.map((x) => [...x].map((c) => (c === "1" ? "0" : "1")).join("")), G = R.map((x) => [...x].reverse().join(""));
/** Con qué juego va cada uno de los seis dígitos de la izquierda: así se escribe el primero, que no tiene barras propias. */
const PARIDAD = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

/** Dígito verificador de GS1: desde la derecha, pesos 3 y 1. */
export function verificador(digitos: string): number {
    let s = 0; for (let i = 0; i < digitos.length; i++) s += Number(digitos[digitos.length - 1 - i]) * (i % 2 ? 1 : 3);
    return (10 - (s % 10)) % 10;
}

function ean13(v: string): Pick<Barras, "modulos" | "guardas" | "textos" | "quieta"> {
    const p = PARIDAD[Number(v[0])]!, izq = [...v.slice(1, 7)].map((d, i) => (p[i] === "L" ? L : G)[Number(d)]).join(""), der = [...v.slice(7)].map((d) => R[Number(d)]).join("");
    return { modulos: `101${izq}01010${der}101`, guardas: [[0, 3], [45, 50], [92, 95]], quieta: [11, 7], textos: [{ texto: v[0]!, x: -9, ancho: 7 }, { texto: v.slice(1, 7), x: 3, ancho: 42 }, { texto: v.slice(7), x: 50, ancho: 42 }] };
}
function ean8(v: string): Pick<Barras, "modulos" | "guardas" | "textos" | "quieta"> {
    const izq = [...v.slice(0, 4)].map((d) => L[Number(d)]).join(""), der = [...v.slice(4)].map((d) => R[Number(d)]).join("");
    return { modulos: `101${izq}01010${der}101`, guardas: [[0, 3], [31, 36], [64, 67]], quieta: [7, 7], textos: [{ texto: v.slice(0, 4), x: 3, ancho: 28 }, { texto: v.slice(4), x: 36, ancho: 28 }] };
}
function upca(v: string): Pick<Barras, "modulos" | "guardas" | "textos" | "quieta"> {
    // Es un EAN-13 que parte con cero; solo cambia cómo se escribe y que el primer y el último dígito bajan con las guardas.
    return { modulos: ean13(`0${v}`).modulos, guardas: [[0, 10], [45, 50], [85, 95]], quieta: [9, 9], textos: [{ texto: v[0]!, x: -8, ancho: 6 }, { texto: v.slice(1, 6), x: 11, ancho: 33 }, { texto: v.slice(6, 11), x: 51, ancho: 33 }, { texto: v[11]!, x: 97, ancho: 6 }] };
}

/** Anchos de barra y espacio de los 106 símbolos de Code 128 (el 106 es el fin, con una barra más). */
const ANCHOS = ("212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112").split(" ");
export const TABLA_128: readonly string[] = ANCHOS;
const INICIO_B = 104, INICIO_C = 105, A_B = 100, A_C = 99, FIN = 106;

/** Los símbolos de un texto, pasando a la tabla de pares de dígitos (C) solo cuando acorta. */
export function simbolos128(texto: string): number[] {
    const s: number[] = []; let tabla = "", i = 0;
    const digitos = (desde: number) => { let n = 0; while (/\d/.test(texto[desde + n] ?? "")) n++; return n; };
    while (i < texto.length) {
        const n = digitos(i), alFinal = i + n === texto.length, conviene = tabla === "C" ? n >= 2 : n >= (i === 0 && alFinal ? 2 : i === 0 || alFinal ? 4 : 6);
        if (conviene) {
            // Con una cantidad impar, el primer dígito va en la tabla B y el resto queda en pares.
            if (tabla !== "C" && n % 2) { if (!tabla) s.push(INICIO_B); tabla = "B"; s.push(texto.charCodeAt(i) - 32); i++; }
            if (tabla !== "C") { s.push(tabla ? A_C : INICIO_C); tabla = "C"; }
            while (digitos(i) >= 2) { s.push(Number(texto.slice(i, i + 2))); i += 2; }
        } else { if (tabla !== "B") { s.push(tabla ? A_B : INICIO_B); tabla = "B"; } s.push(texto.charCodeAt(i) - 32); i++; }
    }
    return [...s, s.reduce((t, v, k) => t + v * (k || 1), 0) % 103, FIN];
}
function code128(texto: string): Pick<Barras, "modulos" | "guardas" | "textos" | "quieta"> {
    const modulos = simbolos128(texto).map((v) => [...ANCHOS[v]!].map((a, i) => (i % 2 ? "0" : "1").repeat(Number(a))).join("")).join("");
    return { modulos, guardas: [], quieta: [10, 10], textos: [{ texto, x: 0, ancho: modulos.length }] };
}

const LARGO = { ean13: 13, ean8: 8, upca: 12 } as const;
export const NOMBRES: Record<Formato, string> = { ean13: "EAN-13", ean8: "EAN-8", upca: "UPC-A", code128: "Code 128" };

export function codificar(entrada: string, formato: Formato): Resultado {
    if (formato === "code128") {
        const t = entrada.trim(); if (!t) return { ok: false, motivo: "Escribe el texto o número del código." };
        if (!/^[\x20-\x7e]+$/.test(t)) return { ok: false, motivo: "Code 128 no admite tildes, ñ ni emojis: usa letras sin tilde, números y signos." };
        if (t.length > 60) return { ok: false, motivo: "Con más de 60 caracteres las barras quedan tan finas que el lector falla." };
        return { ok: true, completado: false, barras: { formato, valor: t, ...code128(t) } };
    }
    const n = LARGO[formato], v = entrada.replace(/[\s-]/g, ""); if (!v) return { ok: false, motivo: `Escribe los ${n - 1} dígitos: el último se calcula solo.` };
    if (!/^\d+$/.test(v)) return { ok: false, motivo: `${NOMBRES[formato]} lleva solo números. Para letras usa Code 128.` };
    if (v.length !== n && v.length !== n - 1) return { ok: false, motivo: `${NOMBRES[formato]} lleva ${n} dígitos, o ${n - 1} y el último se calcula solo. Escribiste ${v.length}.` };
    const cuerpo = v.slice(0, n - 1), dv = verificador(cuerpo);
    if (v.length === n && Number(v[n - 1]) !== dv) return { ok: false, motivo: `El último dígito no calza: con ${cuerpo} tiene que ser ${dv}. Revisa si hay un número cambiado.` };
    const valor = `${cuerpo}${dv}`; return { ok: true, completado: v.length < n, barras: { formato, valor, ...(formato === "ean13" ? ean13 : formato === "ean8" ? ean8 : upca)(valor) } };
}

/** Tramos seguidos de barras: [módulo, ancho]. Un rectángulo por barra, sin rayas claras entre módulos vecinos. */
export function tramos(modulos: string): [number, number][] { return [...modulos.matchAll(/1+/g)].map((m) => [m.index, m[0].length]); }

export interface Aspecto { /** Ancho de un módulo, en milímetros (0,33 es el tamaño nominal de EAN). */ modulo: number; /** Alto de las barras, en milímetros. */ alto: number; conTexto: boolean; color: string; fondo: string | null }

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n2 = (n: number) => String(Math.round(n * 1000) / 1000);

/** Medidas del dibujo completo, en milímetros. */
export function medidas(b: Barras, a: Aspecto) {
    const ancho = (b.modulos.length + b.quieta[0] + b.quieta[1]) * a.modulo, letra = Math.max(2.2, Math.min(4.2, a.modulo * 9.5));
    return { ancho, letra, baja: a.conTexto && b.guardas.length ? letra * 0.42 : 0, total: a.alto + (a.conTexto ? letra * 1.15 : 0) };
}

export function aSvg(b: Barras, a: Aspecto): string {
    const { ancho, letra, baja, total } = medidas(b, a), x0 = b.quieta[0] * a.modulo;
    const barras = tramos(b.modulos).map(([x, w]) => { const g = b.guardas.some(([i, f]) => x >= i && x < f); return `M${n2(x0 + x * a.modulo)} 0h${n2(w * a.modulo)}v${n2(a.alto + (g ? baja : 0))}h-${n2(w * a.modulo)}z`; }).join("");
    const textos = a.conTexto ? b.textos.map((t) => {
        const w = t.ancho * a.modulo, pide = b.guardas.length && t.texto.length > 1 ? ` textLength="${n2(w * 0.9)}" lengthAdjust="spacing"` : t.texto.length * letra * 0.62 > w ? ` textLength="${n2(w)}" lengthAdjust="spacingAndGlyphs"` : "";
        return `<text x="${n2(x0 + t.x * a.modulo + w / 2)}" y="${n2(a.alto + letra * 0.95)}" text-anchor="middle"${pide}>${xml(t.texto)}</text>`;
    }).join("") : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n2(ancho)}mm" height="${n2(total)}mm" viewBox="0 0 ${n2(ancho)} ${n2(total)}" role="img" aria-label="${xml(`Código de barras ${NOMBRES[b.formato]} ${b.valor}`)}">${a.fondo ? `<rect width="100%" height="100%" fill="${xml(a.fondo)}"/>` : ""}<path fill="${xml(a.color)}" shape-rendering="crispEdges" d="${barras}"/>${textos ? `<g fill="${xml(a.color)}" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${n2(letra)}">${textos}</g>` : ""}</svg>`;
}

export interface Etiqueta { codigo: string; nombre: string; precio: string }
export const MAX_ETIQUETAS = 500;
/** Una etiqueta por línea: código, nombre y precio, separados por tabulación (pegado desde una planilla) o punto y coma. */
export function leerEtiquetas(texto: string): Etiqueta[] {
    return texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, MAX_ETIQUETAS).map((l) => { const [codigo = "", nombre = "", precio = ""] = l.split(l.includes("\t") ? "\t" : ";").map((x) => x.trim()); return { codigo, nombre, precio }; });
}

/** El formato que calza con un código suelto: por su largo y su dígito verificador. */
export function adivinar(codigo: string): Formato {
    const v = codigo.replace(/[\s-]/g, "");
    for (const f of ["ean13", "upca", "ean8"] as const) if (/^\d+$/.test(v) && v.length === LARGO[f] && verificador(v.slice(0, -1)) === Number(v.at(-1))) return f;
    return "code128";
}
