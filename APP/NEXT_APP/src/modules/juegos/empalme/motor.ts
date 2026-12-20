import { azarCon, barajar, semillaDe } from "../comun/azar";

/**
 * Empalme: la chispa pasa de un punto a otro solo cuando, desde donde se mira, los dos se tocan. Sin DOM.
 *
 * La cámara es ortográfica: dos puntos p y q se ven en el mismo lugar únicamente si se mira a lo largo de la línea que los
 * une. Cada par tiene entonces una sola mirada posible (giro y altura), y sirve si la maqueta puede girar hasta ella. Los
 * objetos altos de la esquina están al fondo, así que casi ninguno se alinea con otro: los volantines, altos y adelante, los
 * conectan. Diseño: docs/superpowers/specs/2026-12-20-empalme-design.md.
 */
export type V3 = readonly [number, number, number];
/** Hacia dónde se mira, en radianes: 0 de giro es la vista de la portada. */
export interface Vista { giro: number; alto: number }
export interface Punto { id: string; nombre: string; p: V3; /** Solo los volantines: cuál de los colores lleva. */ color?: number }
/** Dos puntos (a < b) y la mirada desde la que se tocan. */
export interface Union { a: number; b: number; vista: Vista }
export interface Nivel {
    puntos: Punto[];
    uniones: Union[];
    inicio: number;
    meta: number;
    /** Hay que pasar por ellos antes de llegar a la meta. */
    obligatorios: number[];
    /** Uniones que se pueden gastar. */
    energia: number;
    /** Las de la solución más corta. */
    optimo: number;
}

export const GRADOS = Math.PI / 180;
/** Desde dónde mira la portada a la esquina (escena.js: az). */
const RUMBO = 43 * GRADOS;
/** Lo que se deja girar: la maqueta está hecha para verse hasta aquí. */
export const LIMITE = { giro: 62 * GRADOS, altoMin: 14 * GRADOS, altoMax: 44 * GRADOS };
export const REPOSO: Vista = { giro: 0, alto: 29 * GRADOS };
/** A qué distancia (en metros de la maqueta, vistos en pantalla) dos puntos se tocan. */
export const TOLERANCIA = 0.5;
/** El punto alrededor del que gira la vista y lo que cabe en el cuadro, en metros. */
export const CENTRO: V3 = [-3.1, 3.2, -3.2];
export const MARCO = { ancho: 26.25, alto: 21 };

/** En el plano de la mirada: hacia la derecha y hacia arriba del centro, en metros. */
export function proyectar([x, y, z]: V3, v: Vista): [number, number] {
    const a = RUMBO - v.giro, dx = x - CENTRO[0], dy = y - CENTRO[1], dz = z - CENTRO[2];
    return [dx * Math.cos(a) - dz * Math.sin(a), dy * Math.cos(v.alto) - (dx * Math.sin(a) + dz * Math.cos(a)) * Math.sin(v.alto)];
}

export function distancia(p: V3, q: V3, v: Vista): number {
    const [a, b] = proyectar(p, v), [c, d] = proyectar(q, v);
    return Math.hypot(a - c, b - d);
}

/** La única mirada desde la que p y q se tocan, o null si la maqueta no llega a girar hasta ahí. */
export function alineacion(p: V3, q: V3): Vista | null {
    // Se mira desde el más alto hacia el más bajo: el de arriba queda delante.
    const [a, b] = p[1] >= q[1] ? [p, q] : [q, p];
    const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    const alto = Math.atan2(dy, Math.hypot(dx, dz));
    let giro = RUMBO - Math.atan2(dx, dz);
    giro -= 2 * Math.PI * Math.round(giro / (2 * Math.PI));
    return Math.abs(giro) <= LIMITE.giro && alto >= LIMITE.altoMin && alto <= LIMITE.altoMax ? { giro, alto } : null;
}

export function uniones(puntos: Punto[]): Union[] {
    const r: Union[] = [];
    for (let a = 0; a < puntos.length; a++) for (let b = a + 1; b < puntos.length; b++) {
        const vista = alineacion(puntos[a].p, puntos[b].p);
        if (vista) r.push({ a, b, vista });
    }
    return r;
}

const MIRADAS: Vista[] = [];
for (let g = -1; g <= 1.001; g += 0.25) for (const alto of [LIMITE.altoMin, REPOSO.alto, LIMITE.altoMax]) MIRADAS.push({ giro: g * LIMITE.giro, alto });
/** ¿Se ve entero (con un margen para dibujarlo) desde cualquier mirada? */
export function enMarco(p: V3): boolean {
    return MIRADAS.every((v) => { const [x, y] = proyectar(p, v); return Math.abs(x) <= MARCO.ancho / 2 - 0.7 && Math.abs(y) <= MARCO.alto / 2 - 0.7; });
}

/** Los objetos de la maqueta que conducen: medidos sobre ella, en un sitio que se ve desde toda mirada. */
export const OBJETOS: Punto[] = [
    { id: "farol", nombre: "el farol", p: [2.755, 3.1, -2.77] },
    { id: "camelia", nombre: "el letrero de Las Camelias", p: [-0.38, 3.27, -0.38] },
    { id: "llave", nombre: "la llave del taller", p: [0.46, 3.69, -8.58] },
    { id: "chimenea", nombre: "la chimenea", p: [-4.64, 5.73, -2.75] },
    { id: "extractor", nombre: "el extractor del taller", p: [-3.27, 5.54, -5.96] },
    { id: "letra", nombre: "la «n» de la oficina", p: [-5.2, 6.83, -3.84] },
    { id: "poste", nombre: "el poste del taller", p: [1.903, 6.7, -11.11] },
    { id: "pajaro", nombre: "el poste de los pájaros", p: [-10.2, 7.1, 1.46] },
    { id: "grifo", nombre: "el grifo", p: [-1.16, 0.99, 1.7] },
    { id: "pizarra", nombre: "la pizarra", p: [1.39, 0.83, -0.8] },
    { id: "colectivo", nombre: "el letrero del colectivo", p: [-4.73, 2.3, 2.89] },
    { id: "cono", nombre: "el cono", p: [0.84, 0.6, -5.34] },
    { id: "reja", nombre: "la reja", p: [-10.07, 1.9, -0.03] },
];
const NOMBRES_VOLANTIN = ["el volantín rojo", "el volantín azul", "el volantín amarillo", "el volantín verde", "el volantín blanco", "el volantín naranjo"];
const IDS_VOLANTIN = ["rojo", "azul", "amarillo", "verde", "blanco", "naranjo"];

export type ModoEmpalme = "facil" | "medio" | "dificil";
export interface AjustesModo { objetos: number; volantines: number; optimo: [number, number]; holgura: number; obligatorios: number; maxCaminos: number }
export const MODOS_EMPALME: Record<ModoEmpalme, AjustesModo> = {
    facil: { objetos: 3, volantines: 2, optimo: [2, 3], holgura: 2, obligatorios: 0, maxCaminos: 3 },
    medio: { objetos: 5, volantines: 3, optimo: [4, 5], holgura: 1, obligatorios: 0, maxCaminos: 2 },
    dificil: { objetos: 6, volantines: 4, optimo: [5, 7], holgura: 0, obligatorios: 1, maxCaminos: 1 },
};

const vecinosDe = (n: Pick<Nivel, "uniones">, k: number) => n.uniones.filter((u) => u.a === k || u.b === k).map((u) => (u.a === k ? u.b : u.a));

/** `camino` son los puntos por los que ya pasó la chispa, en orden; está en el último. */
export function puedeUnir(n: Nivel, camino: number[], destino: number): boolean {
    const aqui = camino[camino.length - 1];
    return camino.length - 1 < n.energia && !camino.includes(destino) && aqui !== n.meta
        && (destino !== n.meta || n.obligatorios.every((o) => camino.includes(o))) && vecinosDe(n, aqui).includes(destino);
}

export const gana = (n: Nivel, camino: number[]) => camino[camino.length - 1] === n.meta;

/** Lo que falta para llegar, por el camino más corto; [] si ya llegó y null si desde aquí no se puede. */
export function resolver(n: Nivel, camino: number[]): number[] | null {
    if (gana(n, camino)) return [];
    const visto = new Set<string>(), cola: number[][] = [camino];
    for (let i = 0; i < cola.length; i++) {
        const c = cola[i];
        for (const d of vecinosDe(n, c[c.length - 1])) {
            if (!puedeUnir(n, c, d)) continue;
            const s = [...c, d];
            if (d === n.meta) return s.slice(camino.length);
            const clave = `${d}:${[...s].sort((a, b) => a - b).join()}`;
            if (!visto.has(clave)) { visto.add(clave); cola.push(s); }
        }
    }
    return null;
}

/** Cuántos caminos distintos llegan a la meta en `largo` uniones justas. */
export function contarCaminos(n: Nivel, largo: number): number {
    const seguir = (c: number[]): number => {
        if (gana(n, c)) return c.length - 1 === largo ? 1 : 0;
        if (c.length - 1 >= largo) return 0;
        return vecinosDe(n, c[c.length - 1]).reduce((s, d) => s + (puedeUnir(n, c, d) ? seguir([...c, d]) : 0), 0);
    };
    return seguir([n.inicio]);
}

/**
 * La unión posible más cercana a donde se está mirando, si ya casi se tocan (dentro de 1,8 veces la tolerancia): con qué
 * punto, a qué distancia y cuál es su mirada exacta, para que la vista se deje llevar hasta ella.
 */
export function cerca(n: Nivel, camino: number[], v: Vista): { punto: number; distancia: number; vista: Vista } | null {
    const aqui = camino[camino.length - 1];
    let mejor: { punto: number; distancia: number; vista: Vista } | null = null;
    for (const u of n.uniones) {
        if (u.a !== aqui && u.b !== aqui) continue;
        const punto = u.a === aqui ? u.b : u.a;
        if (!puedeUnir(n, camino, punto)) continue;
        const d = distancia(n.puntos[u.a].p, n.puntos[u.b].p, v);
        if (d <= TOLERANCIA * 1.8 && (!mejor || d < mejor.distancia)) mejor = { punto, distancia: d, vista: u.vista };
    }
    return mejor;
}

const SEPARACION = 7 * GRADOS;
/** Dos uniones del mismo punto casi en la misma mirada: no se sabría cuál se está haciendo. */
const confusas = (us: Union[]) => us.some((a, i) => us.some((b, j) => j > i && (a.a === b.a || a.a === b.b || a.b === b.a || a.b === b.b)
    && Math.hypot(a.vista.giro - b.vista.giro, a.vista.alto - b.vista.alto) < SEPARACION));

/** Un volantín en el cielo de adelante, entre 5 y 11 metros de alto. */
function volantinAlAzar(azar: () => number): V3 {
    const r = (a: number, b: number) => Math.round((a + (b - a) * azar()) * 100) / 100;
    return [r(-7, 8), r(5, 11), r(-7, 8)];
}

/** El mismo nivel para la misma semilla. Se arma al azar y se queda el primero que cumple todo lo del modo. */
export function generar(modo: ModoEmpalme, semilla: number): Nivel {
    const m = MODOS_EMPALME[modo], azar = azarCon(semilla), camelia = OBJETOS.find((o) => o.id === "camelia")!, otros = OBJETOS.filter((o) => o !== camelia);
    for (;;) {
        const puntos: Punto[] = [camelia, ...barajar(otros.slice(), azar).slice(0, m.objetos - 1)];
        const colores = barajar([0, 1, 2, 3, 4, 5], azar);
        let intentos = 0;
        while (puntos.length < m.objetos + m.volantines && intentos++ < 40) {
            const p = volantinAlAzar(azar);
            if (!enMarco(p) || puntos.some((q) => Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]) < 2.6 || distancia(p, q.p, REPOSO) < TOLERANCIA * 2.6)) continue;
            const color = colores[puntos.length - m.objetos];
            puntos.push({ id: IDS_VOLANTIN[color], nombre: NOMBRES_VOLANTIN[color], p, color });
        }
        if (puntos.length < m.objetos + m.volantines) continue;
        if (puntos.some((p, i) => puntos.some((q, j) => j > i && distancia(p.p, q.p, REPOSO) <= TOLERANCIA * 2))) continue;
        const us = uniones(puntos);
        if (us.length < puntos.length - 1 || confusas(us)) continue;
        // Todos los puntos sirven para algo: aunque sea para equivocarse.
        if (puntos.some((_, k) => !us.some((u) => u.a === k || u.b === k))) continue;
        // La chispa parte en un objeto, nunca en un volantín.
        for (const inicio of barajar(puntos.map((_, k) => k).slice(1, m.objetos), azar)) {
            const libres = barajar(puntos.map((_, k) => k).filter((k) => k !== 0 && k !== inicio), azar);
            for (const obligatorios of m.obligatorios ? libres.map((o) => [o]) : [[]]) {
                const n: Nivel = { puntos, uniones: us, inicio, meta: 0, obligatorios, energia: m.optimo[1], optimo: 0 };
                const largo = resolver(n, [inicio])?.length ?? 0;
                if (largo < m.optimo[0]) continue;
                // El obligatorio tiene que desviar: si el camino corto ya pasaba por él, no agrega nada.
                if (obligatorios.length && (resolver({ ...n, obligatorios: [] }, [inicio])?.length ?? 99) >= largo) continue;
                if (contarCaminos(n, largo) > m.maxCaminos) continue;
                return { ...n, energia: largo + m.holgura, optimo: largo };
            }
        }
    }
}

export interface NivelGuardable extends Nivel { modo: ModoEmpalme; semilla: number }
export const nuevoNivel = (modo: ModoEmpalme, semilla: number): NivelGuardable => ({ ...generar(modo, semilla), modo, semilla });

/** El del día (AAAA-MM-DD en hora de Chile): el mismo para todos. La versión cambia si cambian las reglas. */
export const semillaDelDia = (fecha: string) => semillaDe(`empalme:${fecha}:1`);
export const MODO_DEL_DIA: ModoEmpalme = "medio";
export const delDia = (fecha: string): NivelGuardable => nuevoNivel(MODO_DEL_DIA, semillaDelDia(fecha));
