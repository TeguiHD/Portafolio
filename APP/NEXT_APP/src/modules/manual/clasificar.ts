import { buscar, llana, palabras, raiz, suena, type Indice, type Respuesta } from "./buscar";
import { APARATOS, embarazada, loNombra, senales } from "./persona";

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

/** Dos respuestas que el modelo aprendió ya no están: la del celular se contesta con la de la batería, y arreglar un computador no lo trata el manual. */
const AHORA: Readonly<Record<string, string>> = { "celular-no-carga": "baterias" }, SIN_VOTO = 0.08, SI_DE_COMPUTADOR = new Set(["incendio", "cable", "gas-de-la-estufa", "baterias"]);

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
    const v = new Map<string, number>(); m.clases.forEach((c, i) => v.set(c, e[i]! / suma));
    // Queda el voto más fuerte de los dos, sin sumarlos: sumados, un «cargador» que se prende fuego traía la ficha de la batería.
    for (const [de, a] of Object.entries(AHORA)) { const x = v.get(de) ?? 0, y = v.get(a) ?? 0; v.delete(de); v.set(a, Math.max(x, y)); v.set("nada", (v.get("nada") ?? 0) + Math.min(x, y)); }
    return [...v].map(([clase, p]) => ({ clase, p })).sort((a, b) => b.p - a.p);
}

/** Cuánto pesan las palabras de la ficha al lado de la frase entera, y desde qué seguridad se da por encontrada. Se fijaron antes del examen (F12-7). */
const PALABRAS = 1, SEGURA = 0.5, OTRA = 0.04, /** Un aparato que nadie nombró, o el cargador en medio de otra cosa, detrás de otra respuesta. */ SIN_NOMBRE = 0.1;
/**
 * Junta las dos formas de buscar. Sin los pesos (no bajaron, o el navegador es muy viejo) responden las palabras solas.
 * Si parece ajeno al manual pero algo de él se le acerca, se muestra igual: quien está en apuros no puede perder la ficha por una palabra rara.
 * Si hay alguien herido o en peligro no sale ningún aparato, y si no queda nada que decirle, el 131.
 */
export function elegir(pregunta: string, indice: Indice, pesos: Pesos | null): Respuesta {
    const r = responde(pregunta, indice, pesos);
    // «Se me hincharon los pies y estoy embarazada»: ninguna ficha lo dice, pero hay a quién llamar y una lista de señales.
    return r.como !== "aparte" && embarazada(pregunta) && indice.ids.includes("parto") ? { como: "aparte", ids: ["parto", ...r.ids.filter((x) => x !== "parto")].slice(0, 3) } : r;
}
function responde(pregunta: string, indice: Indice, pesos: Pesos | null): Respuesta {
    const { alguien, primero, despues } = senales(pregunta), r = juntar(pregunta, indice, pesos, alguien, primero ? SIN_NOMBRE : OTRA), hay = (id: string) => indice.ids.includes(id);
    const ids = [...new Set([...(primero ? [primero] : []), ...(despues ? [despues] : []), ...(primero === "violencia" ? ["violencia-mujer"] : []), ...r.ids])].filter(hay).slice(0, 3);
    // Una ficha («Encontrar norte y sur») no puede ser todo lo que recibe quien está en apuros.
    if (alguien && ids.every((id) => indice.ids.indexOf(id) < indice.primeros.length) && hay("herido")) return { como: "aparte", ids: ["herido", ...ids].slice(0, 3) };
    return ids[0] && (ids[0] === primero || ids[0] === despues) ? { como: indice.ids.indexOf(ids[0]) < indice.primeros.length ? "ficha" : "aparte", ids } : primero || despues ? { ...r, ids } : r;
}
function juntar(pregunta: string, indice: Indice, pesos: Pesos | null, alguien: boolean, desde: number): Respuesta {
    const ajenos = APARATOS.filter((id) => alguien || !loNombra(id, pregunta, indice)), con = !!pesos && palabras(pregunta).length > 0, r = buscar(pregunta, indice, alguien || !con ? ajenos : []);
    if (!con) return r;
    const votos = clasificar(pregunta, pesos), n = new Map(votos.map((v) => [v.clase, Math.log(v.p + 1e-6)]));
    // «El compu no parte» no es un parto, ni «se quemó la fuente del pc» una quemadura. Si echa humo o fuego, o se trata de cargarlo, sí hay qué decir.
    if (!alguien && / (compu|computador|computadora|notebook|laptop|pc) /.test(` ${llana(pregunta).replace(/[^a-z0-9ñ]+/g, " ")} `) && !SI_DE_COMPUTADOR.has(votos[0]!.clase)) return { como: "nada", ids: [] };
    // Lo publicado después de aprender los pesos no tiene voto propio: si lo nombran casi entero, parte con uno chico.
    r.ids.forEach((id, i) => n.set(id, (n.get(id) ?? Math.log(r.como === "ficha" ? SIN_VOTO : 1e-6)) + (PALABRAS * (r.como === "cerca" ? 0.8 : 1.4)) / (i + 1)));
    const suma = [...n.values()].reduce((a, x) => a + Math.exp(x), 0), l = [...n].map(([id, x]) => ({ id, p: Math.exp(x) / suma })).filter((x) => !alguien || !APARATOS.includes(x.id)).sort((a, b) => b.p - a.p);
    const van = l.filter((x) => indice.ids.includes(x.id) && x.p >= (indice.ids.includes(l[0]!.id) && !APARATOS.includes(l[0]!.id) && (ajenos.includes(x.id) || x.id === "baterias") ? (x.id === "baterias" && ajenos.includes(x.id) ? 3 : 1) * SIN_NOMBRE : desde)).slice(0, 3).map((x) => x.id);
    if (!van.length) return { como: "nada", ids: [] };
    return { como: l[0]!.id === van[0] && l[0]!.p >= SEGURA ? (indice.ids.indexOf(van[0]!) < indice.primeros.length ? "ficha" : "aparte") : "cerca", ids: van };
}
