import { azarCon, barajar } from "../../juegos/comun/azar";
import { alarmaVisible, correr, mundoNuevo, paso, type Falla, type IdAlarma, type Mundo } from "./planta";

/**
 * El experimento de las dos pantallas: qué se muestra, en qué orden, cómo se evalúa y qué se puede decir al final.
 * Cada persona ve las dos; cambia solo el color de lo que está normal. Sin DOM.
 */
export type Pantalla = "A" | "B";
export type Formato = "corto" | "completo";
export interface Caso { falla: Falla | null; alarma: IdAlarma | null; volumen: number; conjunto: number }
export interface Ensayo extends Caso { pantalla: Pantalla; /** Milisegundos con el punto de fijación antes de mostrar la pantalla. */ espera: number }
/** Lo que hizo la persona: cuándo presionó (null si no lo hizo) y qué eligió después. */
export interface Respuesta { ms: number | null; elige: IdAlarma | null }
export type Resultado = "acierto" | "confusion" | "omision" | "rechazo" | "falsa";

/** Lo que se espera a que alguien responda, y lo que cuesta equivocarse u omitir. */
export const TOPE_MS = 4000;
const FALLAS: [Falla, IdAlarma][] = [["entrada", "nivel-alto"], ["perdida", "nivel-bajo"], ["bomba", "falla-bomba"], ["valvula", "falla-valvula"]];
/** Cuatro juegos de condiciones iniciales, en litros: con falla y normales. */
const CONJUNTOS: [number[], number[]][] = [
    [[460, 540], [493, 497, 503, 507]], [[470, 530], [483, 487, 513, 517]], [[480, 520], [473, 477, 523, 527]], [[490, 510], [463, 467, 533, 537]],
];
export const CASOS: Caso[] = CONJUNTOS.flatMap(([con, sin], conjunto) => [
    ...con.flatMap((volumen) => FALLAS.map(([falla, alarma]): Caso => ({ falla, alarma, volumen, conjunto }))),
    ...sin.map((volumen): Caso => ({ falla: null, alarma: null, volumen, conjunto })),
]);

export const FORMATOS: Record<Formato, { bloques: number; minutos: string }> = { corto: { bloques: 2, minutos: "2 minutos" }, completo: { bloques: 4, minutos: "5 minutos" } };
/** La misma cantidad de bloques con cada pantalla, y la primera se alterna entre personas. */
export const SECUENCIAS: Record<Formato, Pantalla[][]> = { corto: [["A", "B"], ["B", "A"]], completo: [["A", "B", "B", "A"], ["B", "A", "A", "B"]] };

/** Mezcla sin dejar tres casos del mismo tipo seguidos. */
function mezclar(casos: Caso[], azar: () => number): Caso[] {
    for (;;) {
        const m = barajar([...casos], azar);
        if (m.every((c, i) => i < 2 || c.alarma !== m[i - 1].alarma || c.alarma !== m[i - 2].alarma)) return m;
    }
}
export function armarEnsayos(formato: Formato, semilla: number): { secuencia: Pantalla[]; bloques: Ensayo[][] } {
    const azar = azarCon(semilla), secuencia = SECUENCIAS[formato][semilla % 2];
    const conjuntos = barajar([0, 1, 2, 3], azar);
    return {
        secuencia,
        bloques: secuencia.map((pantalla, b) => mezclar(CASOS.filter((c) => c.conjunto === conjuntos[b]), azar).map((c) => ({ ...c, pantalla, espera: 800 + Math.round(azar() * 800) }))),
    };
}

/** Seis ensayos para entender la tarea: las cuatro alarmas y dos normales, alternando las pantallas. No se miden. */
export function practica(semilla: number): Ensayo[] {
    const azar = azarCon(semilla ^ 0x5eed), casos = CASOS.filter((c) => c.conjunto === 3);
    const elegidos = [...FALLAS.map(([f]) => casos.find((c) => c.falla === f)!), ...casos.filter((c) => !c.falla).slice(0, 2)];
    return mezclar(elegidos, azar).map((c, i) => ({ ...c, pantalla: i % 2 ? "B" : "A", espera: 900 }));
}

/** Lo que se muestra: la planta en el instante en que aparece la alarma, o andando normal. */
export function estimulo(c: Pick<Caso, "falla" | "volumen">): Mundo {
    let m = mundoNuevo(c.volumen);
    if (!c.falla) return correr(m, [], 3);
    while (!alarmaVisible(m)) m = paso(m, [c.falla]);
    return m;
}

/** El tiempo penalizado evita premiar una pantalla donde se responde rápido y mal. Los normales van aparte. */
export function evaluar(e: Pick<Ensayo, "alarma">, r: Respuesta): { tipo: Resultado; penalizado: number | null } {
    if (e.alarma === null) return { tipo: r.ms === null ? "rechazo" : "falsa", penalizado: null };
    if (r.ms === null) return { tipo: "omision", penalizado: TOPE_MS };
    return r.elige === e.alarma ? { tipo: "acierto", penalizado: r.ms } : { tipo: "confusion", penalizado: TOPE_MS };
}

const media = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
export interface PorPantalla { /** Media del tiempo penalizado, en ms. */ tiempo: number; /** Fracción de alarmas bien identificadas. */ aciertos: number; omisiones: number; confusiones: number; falsas: number }
export interface Resumen {
    A: PorPantalla;
    B: PorPantalla;
    /** Cuánto más se demoró con A que con B, en ms. */ diferencia: number;
    /** Intervalo del 95 % de esa diferencia, remuestreando los ensayos. */ intervalo: [number, number];
    /** La más rápida, solo si el intervalo no incluye el cero. */ lectura: Pantalla | "sin-diferencia";
}
export function resumir(ensayos: Pick<Ensayo, "pantalla" | "alarma">[], respuestas: Respuesta[]): Resumen {
    const tiempos: Record<Pantalla, number[]> = { A: [], B: [] };
    const cuenta = (): Record<Resultado, number> => ({ acierto: 0, confusion: 0, omision: 0, rechazo: 0, falsa: 0 });
    const c: Record<Pantalla, Record<Resultado, number>> = { A: cuenta(), B: cuenta() };
    ensayos.forEach((e, i) => {
        const { tipo, penalizado } = evaluar(e, respuestas[i]);
        c[e.pantalla][tipo]++;
        if (penalizado !== null) tiempos[e.pantalla].push(penalizado);
    });
    const de = (p: Pantalla): PorPantalla => ({ tiempo: media(tiempos[p]), aciertos: c[p].acierto / tiempos[p].length, omisiones: c[p].omision, confusiones: c[p].confusion, falsas: c[p].falsa });
    const azar = azarCon(20261220), otra = (x: number[]) => media(x.map(() => x[Math.floor(azar() * x.length)]));
    const muestras = Array.from({ length: 2000 }, () => otra(tiempos.A) - otra(tiempos.B)).sort((a, b) => a - b);
    const A = de("A"), B = de("B"), intervalo: [number, number] = [muestras[49], muestras[1949]];
    return { A, B, diferencia: A.tiempo - B.tiempo, intervalo, lectura: intervalo[0] > 0 ? "B" : intervalo[1] < 0 ? "A" : "sin-diferencia" };
}
