/**
 * Un aviso en el formato internacional CAP 1.2, el que usan los servicios de alerta de casi todos los países.
 * Nunca se inventa un nivel ni se resume con palabras propias: evento, título y texto son los del organismo, y se muestran como texto.
 * No sale nada de `sender`, `contact` ni `parameter`: ahí vienen correos y nombres de quien estaba de turno.
 */
import { aMinuto, deIso, enlace, enElMapa, numero, redondea, texto, type Minuto } from "./comun";
import { dice, hijos, leerXml } from "./xml";

/** 1 menor, 2 moderado, 3 severo, 4 extremo; 0 si el organismo no lo dijo. Es la `severity` de CAP, tal cual. */
export type Nivel = 0 | 1 | 2 | 3 | 4;
const NIVEL: Record<string, Nivel> = { Minor: 1, Moderate: 2, Severe: 3, Extreme: 4 };
export interface Aviso {
    id: string; /** Dos letras (ISO 3166). */ pais: string; de: string;
    evento: string; nivel: Nivel; /** El organismo pide actuar ya. */ ya: boolean;
    emitido: Minuto; desde: Minuto; hasta: Minuto; /** El aviso no traía término: `hasta` es un día después de emitido. */ sinFin: boolean;
    titulo: string; texto: string; hacer: string; zona: string; idioma: string; enlace: string | null;
    /** Contornos como [la, lo, la, lo…], simplificados. Vacío si el organismo solo nombra la zona. */
    formas: number[][]; punto: [number, number] | null;
}
const DIA = 1440, MAX_VERTICES = 240;
/** Algunos servicios (Irlanda, Costa Rica) escriben HTML dentro del texto: se sacan las etiquetas para que no se lean. Aunque quedara una, se muestra como texto. */
const parrafo = (x: string, tope: number) => { const t = texto(/[<&]/.test(x) ? x.replace(/<\/?[a-z][^<>]{0,300}>/gi, " ").replace(/&nbsp;/g, " ") : x, tope + 1); return t.length > tope ? `${t.slice(0, tope).replace(/\s+\S*$/, "")}…` : t; };
/** Saca puntos que no cambian el dibujo (Douglas–Peucker, en grados). Si aún sobran, afloja la tolerancia: un aviso de verdad trajo 4,9 MB de contorno. */
export function simplificar(p: readonly number[], tolerancia = .01): number[] {
    const n = p.length / 2; if (n < 5) return p.map((x) => redondea(x, 3));
    for (let tol = tolerancia; ; tol *= 2) {
        const queda = new Uint8Array(n); queda[0] = queda[n - 1] = 1; const van: [number, number][] = [[0, n - 1]]; let son = 2;
        while (van.length) {
            const [a, b] = van.pop()!, ax = p[2 * a]!, ay = p[2 * a + 1]!, dx = p[2 * b]! - ax, dy = p[2 * b + 1]! - ay, l = dx * dx + dy * dy; let peor = 0, k = -1;
            for (let i = a + 1; i < b; i++) { const x = p[2 * i]! - ax, y = p[2 * i + 1]! - ay, t = l ? Math.max(0, Math.min(1, (x * dx + y * dy) / l)) : 0, d = (x - t * dx) ** 2 + (y - t * dy) ** 2; if (d > peor) { peor = d; k = i; } }
            if (k > 0 && peor > tol * tol) { queda[k] = 1; son++; van.push([a, k], [k, b]); }
        }
        if (son <= MAX_VERTICES || tol > 5) { const s: number[] = []; for (let i = 0; i < n; i++) if (queda[i]) s.push(redondea(p[2 * i]!, 3), redondea(p[2 * i + 1]!, 3)); return s; }
    }
}
/** «-52.61,-69.29 -52.44,-69.41 …»: latitud primero. Un vértice malo anula el contorno; un contorno a medias mentiría sobre a quién avisa. */
function contorno(s: string): number[] | null {
    if (s.length > 6_000_000) return null; const p: number[] = [];
    for (const m of s.trim().split(/\s+/)) { const c = m.indexOf(","), la = numero(m.slice(0, c)), lo = numero(m.slice(c + 1)); if (c < 1 || !enElMapa(la, lo)) return null; p.push(la, lo!); }
    return p.length >= 6 ? p : null;
}
function circulo(s: string): number[] | null {
    const m = /^\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s+([\d.]+)\s*$/.exec(s), la = numero(m?.[1]), lo = numero(m?.[2]), r = numero(m?.[3]); if (!enElMapa(la, lo) || r === null || r > 2000) return null;
    const p: number[] = [], g = Math.max(r, .5) / 111.2; for (let i = 0; i <= 24; i++) { const a = i / 24 * 2 * Math.PI; p.push(Math.max(-90, Math.min(90, la + g * Math.cos(a))), lo! + g * Math.sin(a) / Math.max(.05, Math.cos(la * Math.PI / 180))); } return p;
}
/** El centro del contorno más grande, por área; sirve para poner la marca, no para decidir si alguien está adentro. */
function centro(formas: readonly number[][]): [number, number] | null {
    let mejor = -1, sale: [number, number] | null = null;
    for (const p of formas) { let a = 0, x = 0, y = 0; for (let i = 0; i + 3 < p.length; i += 2) { const c = p[i]! * p[i + 3]! - p[i + 2]! * p[i + 1]!; a += c; x += (p[i]! + p[i + 2]!) * c; y += (p[i + 1]! + p[i + 3]!) * c; } if (Math.abs(a) > mejor) { mejor = Math.abs(a); sale = a ? [redondea(x / (3 * a), 3), redondea(y / (3 * a), 3)] : [p[0]!, p[1]!]; } }
    return sale;
}
const elegir = <T>(l: readonly T[], idioma: (x: T) => string): T[] => { for (const q of ["es", "en", "pt", "fr"]) { const s = l.filter((x) => idioma(x).toLowerCase().startsWith(q)); if (s.length) return s; } const p = l[0]; return p ? l.filter((x) => idioma(x) === idioma(p)) : []; };

/** Un archivo CAP. Sale una lista: el mismo aviso puede traer una parte por zona o por nivel. Las traducciones se descartan y queda una. */
export function leerCap(xml: string, quien: { pais: string; nombre: string }, ahora: number): { avisos: Aviso[]; id: string; anula: string[] } {
    const a = leerXml(xml); if (a.n !== "alert") throw new Error("CAP: no es un aviso");
    const id = texto(dice(a, "identifier"), 200), enviado = deIso(dice(a, "sent")), tipo = dice(a, "msgType"); if (!id || enviado === null) throw new Error("CAP: sin identificador o sin hora");
    // «Test», «Exercise», «System» y «Draft» son pruebas. Lo que no es público tampoco se muestra.
    const nada = { avisos: [], id, anula: [] as string[] }; if (dice(a, "status") !== "Actual" || (dice(a, "scope") || "Public") !== "Public" || !["Alert", "Update", "Cancel"].includes(tipo)) return nada;
    const anula = tipo === "Alert" ? [] : dice(a, "references").split(/\s+/).map((x) => texto(x.split(",")[1], 200)).filter(Boolean); if (tipo === "Cancel") return { ...nada, anula };
    const emitido = aMinuto(enviado), avisos: Aviso[] = [];
    for (const [i, f] of elegir(hijos(a, "info"), (x) => dice(x, "language") || "en").entries()) {
        const fin = deIso(dice(f, "expires")), hasta = fin === null ? emitido + DIA : aMinuto(fin); if (hasta < aMinuto(ahora)) continue;
        const areas = hijos(f, "area"), formas = areas.flatMap((x) => [...hijos(x, "polygon").map((p) => contorno(p.t)), ...hijos(x, "circle").map((c) => circulo(c.t))]).filter((x) => x !== null).slice(0, 60).map((x) => simplificar(x));
        avisos.push({
            id: `${id}#${i}`, pais: quien.pais, de: quien.nombre, evento: texto(dice(f, "event"), 90), nivel: NIVEL[dice(f, "severity")] ?? 0, ya: dice(f, "urgency") === "Immediate",
            emitido, desde: aMinuto(deIso(dice(f, "onset")) ?? deIso(dice(f, "effective")) ?? enviado), hasta, sinFin: fin === null,
            titulo: parrafo(dice(f, "headline"), 180), texto: parrafo(dice(f, "description"), 900), hacer: parrafo(dice(f, "instruction"), 600), zona: parrafo(areas.map((x) => dice(x, "areaDesc")).filter(Boolean).join("; "), 200), idioma: texto(dice(f, "language"), 10) || "en",
            enlace: enlace(dice(f, "web")), formas, punto: centro(formas),
        });
    }
    return { avisos, id, anula };
}
