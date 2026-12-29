import { buscar, llana, palabras, raiz, suena, type Indice, type Respuesta } from "./buscar";

/**
 * Elige la ficha leyendo la frase entera, no palabra por palabra. Es una suma de pesos aprendidos con frases escritas para esto
 * (`scripts/manual/entrenar.mts`): cada trozo de lo escrito empuja hacia una ficha, hacia otra ayuda o hacia «no lo trato». Corre en el teléfono.
 */
export const CAJONES = 1 << 15;
const cajon = (t: string) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return (h ^ (h >>> 15)) & (CAJONES - 1); };

/** En qué se parte una frase: palabras, pares de palabras seguidas y pedazos de tres a cinco letras, que aguantan los errores al escribir. */
export function rasgos(frase: string): number[] {
    const l = (llana(frase).match(/\*?\d{2,4}|[a-zñ]+/g) ?? []).slice(0, 60).map(suena).filter(Boolean), r = l.map((p) => (/\d/.test(p) ? p : raiz(p))), s = new Set<number>();
    r.forEach((p, i) => { s.add(cajon(`p${p}`)); if (i) s.add(cajon(`d${r[i - 1]} ${p}`)); if (i > 1) s.add(cajon(`t${r[i - 2]} ${p}`)); });
    for (const p of l) { const w = `<${p}>`; if (p.length > 2) for (let n = 3; n < 6; n++) for (let i = 0; i + n <= w.length; i++) s.add(cajon(`l${w.slice(i, i + n)}`)); }
    return [...s];
}

/** Los pesos van en base64 y por columnas, que se comprimen mejor: cuántos hay en cada cajón, y después sus clases y sus valores con signo. */
export interface Pesos { clases: string[]; base: number[]; escala: number; datos: string }
export interface Voto { clase: string; p: number }

const abiertos = new WeakMap<Pesos, Map<number, [number, number][]>>();
function abre(m: Pesos) {
    let t = abiertos.get(m); if (t) return t; t = new Map(); const b = Uint8Array.from(atob(m.datos), (c) => c.charCodeAt(0)), n = (b.length - CAJONES) / 2;
    for (let k = 0, i = CAJONES; k < CAJONES; k++) if (b[k]) t.set(k, Array.from({ length: b[k]! }, () => { const v: [number, number] = [b[i]!, ((b[i + n]! << 24) >> 24) * m.escala]; i++; return v; }));
    abiertos.set(m, t); return t;
}

/** Todas las clases, de más a menos probable. */
export function clasificar(frase: string, m: Pesos): Voto[] {
    const t = abre(m), l = rasgos(frase), n = [...m.base], q = 1 / Math.sqrt(l.length || 1);
    for (const k of l) for (const [c, v] of t.get(k) ?? []) n[c]! += v * q;
    const alto = Math.max(...n), e = n.map((x) => Math.exp(x - alto)), suma = e.reduce((a, b) => a + b, 0);
    return m.clases.map((clase, i) => ({ clase, p: e[i]! / suma })).sort((a, b) => b.p - a.p);
}

/** Cuánto pesan las palabras de la ficha al lado de la frase entera, y desde qué seguridad se da por encontrada. Se fijaron antes del examen (F12-7). */
const PALABRAS = 1, SEGURA = 0.5, OTRA = 0.04;
/**
 * Junta las dos formas de buscar. Sin los pesos (no bajaron, o el navegador es muy viejo) responden las palabras solas.
 * Si parece ajeno al manual pero algo de él se le acerca, se muestra igual: quien está en apuros no puede perder la ficha por una palabra rara.
 */
export function elegir(pregunta: string, indice: Indice, pesos: Pesos | null): Respuesta {
    const r = buscar(pregunta, indice); if (!pesos || !palabras(pregunta).length) return r;
    const n = new Map(clasificar(pregunta, pesos).map((v) => [v.clase, Math.log(v.p + 1e-6)]));
    r.ids.forEach((id, i) => n.set(id, (n.get(id) ?? Math.log(1e-6)) + (PALABRAS * (r.como === "cerca" ? 0.8 : 1.4)) / (i + 1)));
    const suma = [...n.values()].reduce((a, x) => a + Math.exp(x), 0), l = [...n].map(([id, x]) => ({ id, p: Math.exp(x) / suma })).sort((a, b) => b.p - a.p), van = l.filter((x) => indice.ids.includes(x.id) && x.p >= OTRA).slice(0, 3).map((x) => x.id);
    if (!van.length) return { como: "nada", ids: [] };
    return { como: l[0]!.id === van[0] && l[0]!.p >= SEGURA ? (indice.ids.indexOf(van[0]!) < indice.primeros.length ? "ficha" : "aparte") : "cerca", ids: van };
}
