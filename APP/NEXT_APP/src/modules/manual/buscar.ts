import { apartes, DECIRES } from "./decires";
import type { Ficha } from "./tipos";

/**
 * El buscador del manual: palabras, sin IA y sin red. Perdona tildes, plurales, una letra mal puesta y lo escrito como suena, y sabe decir que no
 * encontró. El servidor arma el índice y el navegador solo pregunta; por eso no trae nada que dependa de uno de los dos.
 */
/** Los dichos son frases: [de quién, sus palabras]. `texto` dice en qué fichas aparece cada palabra del cuerpo; solo desempata. `peso`: qué tan rara es. */
export interface Indice { ids: string[]; titulos: string[]; primeros: string[]; dichos: [number, string[]][]; texto: Record<string, number[]>; peso: Record<string, number> }
export interface Respuesta { como: "ficha" | "cerca" | "aparte" | "nada"; ids: string[] }

const VACIAS = "a al algo algun alguna alguien ante aca ahi alla ahora altiro asi aun ayer ayuda ayudenme ano anos cada casi como con cual cuando cuanto cuantos da dar de del desde donde dos e el ella ellos en encima entre era eres es esa ese eso esta estan estar estamos estaba este esto estos estoy favor fue ha hace hacer hacen haga hago han hay he hoy ir la las le les lo los mas me mi mia mio mis mucha mucho muchas muchos muy na nada ni no nos nuestro o otra otro pa pal para pero poco por porfa porque pucha puede pueden puedo que quien rato se ser si sin sobre solo son su sus tambien tan tanto te tengo tenemos tiene tienen tipo todo todos toda tres tu un una uno unos urgente urgencia va van ver vez voy y ya yo debo hijo hija hijito hijita hermano hermana hermanito hermanita mama mami papa papi abuelo abuela tata nieto nieta tio tia sobrino marido esposa senora polola pololo vecino vecina amigo amiga cabro cabra chico chica persona gente senor maestro compadre viejo vieja caso cosa pasa paso ocurre saber cierto creo necesito quiero quiere".split(" ");
/** Al recortarlas se confundirían con una emergencia: un partido no es un parto. */
VACIAS.push("partido", "partidos", "partida", "banco", "cuenta", "cuentas", "cuentame", "recien");
export const llana = (t: string) => t.toLowerCase().normalize("NFD").replace(/n\u0303/g, "ñ").replace(/[\u0300-\u036f]/g, "");
/** Como suena en Chile: «kemadura» y «quemadura», «ablar» y «hablar», «serro» y «cerro» quedan iguales. */
export const suena = (p: string) => p.replace(/qu(?=[ei])|k/g, "k").replace(/c(?=[ei])|z/g, "s").replace(/c(?!h)/g, "k").replace(/v/g, "b").replace(/ll/g, "y").replace(/(ch)|h/g, "$1").replace(/g(?=[ei])/g, "j").replace(/gu(?=[ei])/g, "g").replace(/x/g, "s").replace(/(.)\1/g, "$1");
/** «respirando», «respira» y «respirar» son la misma palabra para quien busca. Nunca deja menos de tres letras. */
export const raiz = (p: string) => { const m = /^(.{3,}?)(?:siones|sion|mente|ando|iendo|endo|aron|ieron|aban|aba|adas|ados|ada|ado|idas|idos|ida|ido|amos|emos|imos|ar|er|ir|as|es|os|an|en|io|ia|a|e|i|o|s)$/.exec(p); return m ? m[1]! : p; };
/** Desde qué nota se muestra algo, y desde cuál se da por encontrado. Se fijaron con preguntas de práctica (F12-7). */
const CERCA = 0.7, JUSTA = 1.7;
/** Sin esto, «parto» queda igual que «parte», «parir» igual que «parar», «nació» igual que «NASA» y «avisa» se parece a «avispa». */
const CHOCA: Record<string, string> = { parto: "parto", partos: "parto", parir: "parto", pariendo: "parto", nace: "naser", nacer: "naser", nacio: "naser", nacido: "naser", nacida: "naser", naciendo: "naser", aviso: "avisar", avisa: "avisar", avisar: "avisar", avisarle: "avisar", radar: "radar", radares: "radar" };
const vacias = new Set(VACIAS), corta = (p: string) => CHOCA[p] ?? (/\d/.test(p) ? p : raiz(suena(p)));
export const palabras = (t: string) => (llana(t).match(/\*?\d{3,4}|[a-zñ]{2,}/g) ?? []).filter((p) => !vacias.has(p)).map(corta).filter((p) => p.length > 1);

/** `solo`: nada más que esas fichas, sin teléfonos ni páginas. Es el índice de lo que se lee con tiempo. */
type Leible = Ficha | { id: string; titulo: string; /** Lo que se muestra bajo el título. */ primero: string };
const entera = (f: Leible) => ("pasos" in f ? f : { ...f, sinonimos: [], urgencia: [], casos: [], pasos: [{ orden: f.primero }] });
export function indizar(lista: readonly Leible[], solo = false): Indice {
    const fichas = lista.map(entera);
    const otros = solo ? [] : apartes(fichas.map((f) => f.id));
    const dichos: [number, string[]][] = [], texto: Record<string, number[]> = {}, ya = new Set<string>(), en: Record<string, Set<number>> = {}, n = fichas.length + otros.filter((a) => a.dice).length;
    const dicho = (i: number, frase: string) => { const l = [...new Set(palabras(frase))], k = `${i} ${[...l].sort().join(" ")}`; if (!l.length || ya.has(k)) return; ya.add(k); dichos.push([i, l]); for (const p of l) (en[p] ??= new Set()).add(i); };
    fichas.forEach((f, i) => {
        for (const d of [f.titulo, ...f.titulo.split(/, | [oy] |: /), ...f.sinonimos, ...(DECIRES[f.id] ?? "").split(", ")]) dicho(i, d);
        for (const p of new Set([...f.urgencia, ...f.casos.flatMap((c) => [{ t: c.si }, ...c.puntos])].map((x) => x.t).concat(f.pasos.map((x) => x.orden)).flatMap(palabras))) (texto[p] ??= []).push(i);
    });
    otros.forEach((a, i) => { for (const d of a.dice ? [a.t, ...a.dice.split(", ")] : []) dicho(fichas.length + i, d); });
    return { ids: [...fichas.map((f) => f.id), ...otros.map((a) => a.id)], titulos: [...fichas.map((f) => f.titulo), ...otros.map((a) => a.t)], primeros: fichas.map((f) => f.pasos[0]!.orden), dichos, texto, peso: Object.fromEntries(Object.entries(en).map(([p, s]) => [p, Math.round(100 * Math.log(1 + n / s.size)) / 100])) };
}

/** ¿Se escriben igual salvo una letra cambiada, sobrante, faltante o dada vuelta? */
export function casi(a: string, b: string): boolean {
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
    const ra = a.slice(i, a.length - j), rb = b.slice(i, b.length - j);
    return (ra.length <= 1 && rb.length <= 1) || (ra.length === 2 && rb.length === 2 && ra[0] === rb[1] && ra[1] === rb[0]);
}

/**
 * Las fichas que se leen con tiempo y que la frase nombra: hasta dos, y solo si se dijo casi entero uno de sus nombres. Aquí se perdona menos que
 * en una urgencia: con una letra de diferencia, «radio» ofrecía la ficha del radar.
 */
export function paraLeer(pregunta: string, { ids, dichos, peso }: Indice): string[] {
    const q = palabras(pregunta), dijo = (p: string) => q.some((x) => x === p || (Math.min(x.length, p.length) > 5 && casi(x, p))), nota = new Map<number, number>();
    for (const [i, l] of dichos) {
        const suyas = l.filter(dijo), dicho = suyas.reduce((s, p) => s + peso[p]!, 0), todo = l.reduce((s, p) => s + peso[p]!, 0);
        if (dicho / todo >= (l.length < 3 ? 0.99 : 0.66) && dicho >= 2) nota.set(i, Math.max(nota.get(i) ?? 0, dicho));
    }
    const top = Math.max(0, ...nota.values()); return [...nota].filter(([, n]) => n >= top * 0.7).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([i]) => ids[i]!);
}

/** «¿Cómo funciona un radar?» se pregunta con calma: si ninguna urgencia calza de verdad, lo que explica va antes que los parecidos. */
export const conCalma = (pregunta: string): boolean => /^\W*(como (funciona|se hace)n?|que (es|son)|por que) /.test(llana(pregunta));

/** `fuera`: fichas que no pueden salir en esta respuesta. */
export function buscar(pregunta: string, { ids, primeros, dichos, texto, peso }: Indice, fuera: readonly string[] = []): Respuesta {
    const q = [...new Set(palabras(pregunta))], conocidas = Object.keys(peso), vale = new Map<string, number>();
    // Lo escrito tal cual vale entero; lo que se le parece, un poco menos.
    for (const p of q) { if (peso[p]) vale.set(p, 1); else for (const k of conocidas) if (casi(p, k) || (p.length > 3 && k.length > 3 && Math.abs(p.length - k.length) < 4 && (k.startsWith(p) || p.startsWith(k)))) vale.set(k, Math.max(vale.get(k) ?? 0, 0.9)); }
    const nota = new Map<number, { n: number; mejor: number }>();
    for (const [i, l] of dichos) {
        if (fuera.includes(ids[i]!)) continue;
        let dicho = 0, todo = 0; for (const p of l) { todo += peso[p]!; dicho += peso[p]! * (vale.get(p) ?? 0); } if (!dicho) continue;
        // Una palabra suelta de un dicho largo no es el dicho: cuenta por cuánto de él se dijo, al cuadrado.
        const v = dicho * (dicho / todo) ** 2, a = nota.get(i); if (!a) nota.set(i, { n: v, mejor: v }); else { a.n += v * 0.15; if (v > a.mejor) { a.n += (v - a.mejor) * 0.85; a.mejor = v; } }
    }
    for (const p of q) for (const i of texto[p] ?? []) { const a = nota.get(i); if (a) a.n += 0.25; }
    const orden = [...nota].sort((a, b) => b[1].n - a[1].n), [i, top] = orden[0] ?? [-1, { n: 0, mejor: 0 }]; if (top.mejor < CERCA) return { como: "nada", ids: [] };
    const buenas = orden.filter(([k, x]) => k < primeros.length && x.mejor >= CERCA && x.n >= top.n * 0.4).slice(0, 4).map(([k]) => ids[k]!);
    if (i >= primeros.length) return { como: "aparte", ids: [ids[i]!, ...buenas.slice(0, 2)] };
    return top.mejor >= JUSTA ? { como: "ficha", ids: buenas } : { como: "cerca", ids: buenas.slice(0, 3) };
}
