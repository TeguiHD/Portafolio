/**
 * La planta simulada: una bomba llena un estanque de 1.000 litros y una válvula lo descarga por gravedad. Sin DOM.
 * Parámetros inventados, elegidos para que los cambios se vean en segundos. Cada paso avanza 100 ms: primero la física,
 * con las fallas que haya, y después el diagnóstico, que es lo que la pantalla muestra.
 */
export type Falla = "bomba" | "valvula" | "entrada" | "perdida" | "sensor";
export type IdAlarma = "nivel-alto" | "nivel-bajo" | "falla-bomba" | "falla-valvula";
/** Reconocer registra que alguien la vio; la condición sigue hasta que se corrige. */
export type EstadoAlarma = "normal" | "activa" | "reconocida" | "pendiente";
export interface Alarma { estado: EstadoAlarma; /** Pasos seguidos con la condición presente. */ pasos: number; /** Cuándo apareció, en segundos. */ desde: number | null }
export interface Planta {
    /** Litros en el estanque (0 a 1.000). */ volumen: number;
    /** Apertura real de la válvula (0 a 1). */ apertura: number;
    /** Si la bomba está andando de verdad. */ marcha: boolean;
    /** Nivel que informa el sensor, en %. */ lectura: number;
    /** Litros perdidos por rebalse. */ rebalse: number;
}
export interface Ordenes { bomba: boolean; valvula: boolean }
export interface Mundo {
    planta: Planta;
    alarmas: Record<IdAlarma, Alarma>;
    ordenes: Ordenes;
    /** Litros que han entrado y salido desde el comienzo. */ balance: { entro: number; salio: number };
    /** Segundos simulados. */ t: number;
}

/** Un paso, en segundos. */
export const DT = 0.1;
export const CAPACIDAD = 1000;
const CAUDAL = 20, PERTURBACION = 30;
export const PLANTA: Planta = { volumen: 500, apertura: 1, marcha: true, lectura: 50, rebalse: 0 };
export const LIMITES = { alto: 65, altoVuelve: 62, bajo: 35, bajoVuelve: 38 };
/** Cuántos pasos seguidos debe durar una falla de equipo antes de avisar. */
export const DEMORA = { bomba: 5, valvula: 15 };

export const alarmasNuevas = (): Record<IdAlarma, Alarma> => {
    const a = (): Alarma => ({ estado: "normal", pasos: 0, desde: null });
    return { "nivel-alto": a(), "nivel-bajo": a(), "falla-bomba": a(), "falla-valvula": a() };
};
export const mundoNuevo = (volumen = PLANTA.volumen): Mundo => ({
    planta: { ...PLANTA, volumen, lectura: nivel({ volumen }) }, alarmas: alarmasNuevas(), ordenes: { bomba: true, valvula: true }, balance: { entro: 0, salio: 0 }, t: 0,
});

/** Nivel real del estanque, en %. */
export function nivel(p: Pick<Planta, "volumen">): number { return (100 * p.volumen) / CAPACIDAD; }
/** Caudales de los dos medidores, en litros por segundo. Sale más rápido mientras más lleno está. */
export const caudales = (p: Planta) => ({ entrada: p.marcha ? CAUDAL : 0, salida: CAUDAL * p.apertura * Math.sqrt(p.volumen / 500) });

function fisica(m: Mundo, fallas: readonly Falla[]): Pick<Mundo, "planta" | "balance"> {
    const p = m.planta, hay = (f: Falla) => fallas.includes(f);
    const objetivo = hay("valvula") ? 0 : Number(m.ordenes.valvula);
    const apertura = p.apertura + Math.max(-DT, Math.min(DT, objetivo - p.apertura));
    const marcha = m.ordenes.bomba && !hay("bomba");
    const q = caudales({ ...p, apertura, marcha });
    const entro = DT * (q.entrada + (hay("entrada") ? PERTURBACION : 0));
    // No puede salir más agua de la que hay.
    const salio = Math.min(p.volumen + entro, DT * (q.salida + (hay("perdida") ? PERTURBACION : 0)));
    const libre = p.volumen + entro - salio, volumen = Math.min(CAPACIDAD, libre);
    return {
        planta: { volumen, apertura, marcha, lectura: hay("sensor") ? p.lectura : nivel({ volumen }), rebalse: p.rebalse + libre - volumen },
        balance: { entro: m.balance.entro + entro, salio: m.balance.salio + salio },
    };
}

const SIGUE: Record<EstadoAlarma, [con: EstadoAlarma, sin: EstadoAlarma]> = {
    normal: ["activa", "normal"], activa: ["activa", "pendiente"], reconocida: ["reconocida", "normal"], pendiente: ["activa", "pendiente"],
};
function diagnostico(p: Planta, o: Ordenes, antes: Mundo["alarmas"], t: number): Mundo["alarmas"] {
    const presente = (id: IdAlarma) => antes[id].estado === "activa" || antes[id].estado === "reconocida";
    const condicion: Record<IdAlarma, boolean> = {
        "nivel-alto": presente("nivel-alto") ? p.lectura > LIMITES.altoVuelve : p.lectura >= LIMITES.alto,
        "nivel-bajo": presente("nivel-bajo") ? p.lectura < LIMITES.bajoVuelve : p.lectura <= LIMITES.bajo,
        "falla-bomba": o.bomba && !p.marcha,
        "falla-valvula": Math.abs(Number(o.valvula) - p.apertura) > 0.1 + 1e-9,
    };
    const demora: Record<IdAlarma, number> = { "nivel-alto": 1, "nivel-bajo": 1, "falla-bomba": DEMORA.bomba, "falla-valvula": DEMORA.valvula };
    return Object.fromEntries((Object.keys(condicion) as IdAlarma[]).map((id) => {
        const a = antes[id], pasos = condicion[id] ? a.pasos + 1 : 0;
        const estado = SIGUE[a.estado][pasos >= demora[id] ? 0 : 1];
        return [id, { estado, pasos, desde: estado === "normal" ? null : estado === "activa" && a.estado !== "activa" ? t : a.desde }];
    })) as Mundo["alarmas"];
}

/** Avanza 100 ms con las órdenes vigentes y las fallas que haya. */
export function paso(m: Mundo, fallas: readonly Falla[]): Mundo {
    const t = Math.round((m.t + DT) * 10) / 10, f = fisica(m, fallas);
    return { ...m, ...f, t, alarmas: diagnostico(f.planta, m.ordenes, m.alarmas, t) };
}
export function correr(m: Mundo, fallas: readonly Falla[], segundos: number): Mundo {
    for (let i = Math.round(segundos / DT); i > 0; i--) m = paso(m, fallas);
    return m;
}
export function reconocer(m: Mundo, id: IdAlarma): Mundo {
    const a = m.alarmas[id], estado: EstadoAlarma = a.estado === "activa" ? "reconocida" : a.estado === "pendiente" ? "normal" : a.estado;
    return estado === a.estado ? m : { ...m, alarmas: { ...m.alarmas, [id]: { ...a, estado, desde: estado === "normal" ? null : a.desde } } };
}
export const IDS_ALARMA: readonly IdAlarma[] = ["nivel-alto", "nivel-bajo", "falla-bomba", "falla-valvula"];
/** La primera alarma a la vista, si hay. */
export const alarmaVisible = (m: Mundo): IdAlarma | null => IDS_ALARMA.find((id) => m.alarmas[id].estado !== "normal") ?? null;
