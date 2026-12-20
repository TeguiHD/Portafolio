/**
 * Un PLC de juguete: en cada ciclo lee las entradas, evalúa los peldaños de arriba hacia abajo y copia las bobinas. Los
 * contactos son datos, nunca código: lo que arma la persona no se ejecuta. Sin DOM.
 */
export type Comparacion = "Bajo" | "Alto" | "MuyBajo";
export type Bobina = "Bomba" | "Valvula" | "M1" | "M2" | "M3";
export type Senal = "Auto" | Comparacion | Bobina;
/** Normalmente abierto; con `no`, normalmente cerrado. */
export interface Contacto { de: Senal; no?: boolean }
export interface Peldano {
    bobina: Bobina;
    /** Contactos en serie antes de las ramas. */ serie?: Contacto[];
    /** Ramas en paralelo, cada una con sus contactos en serie. */ ramas: Contacto[][];
    /** Retardo a la conexión (TON), en segundos. */ retardo?: number;
}
export interface Programa { /** % */ arranque: number; /** % */ parada: number; peldanos: Peldano[] }
export interface Entradas { /** Nivel que informa el sensor, en %. */ nivel: number; auto: boolean }
export type Memoria = Partial<Record<Bobina, boolean>> & { /** Segundos que lleva cada retardo, por peldaño. */ esperas?: Partial<Record<number, number>> };

export const BOBINAS: readonly Bobina[] = ["Bomba", "Valvula", "M1", "M2", "M3"];
export const SENALES: readonly Senal[] = ["Auto", "Bajo", "Alto", "MuyBajo", ...BOBINAS];
export const MUY_BAJO = 20;
export const TOPES = { peldanos: 12, contactos: 8, ramas: 4, retardo: 10 };

/** Arranca bajo 45 %, se mantiene andando y para en 80 %. La válvula se cierra si queda muy poca agua. */
export const PROGRAMA: Programa = {
    arranque: 45, parada: 80,
    peldanos: [
        { bobina: "Bomba", serie: [{ de: "Auto" }, { de: "Alto", no: true }], ramas: [[{ de: "Bajo" }], [{ de: "Bomba" }]] },
        { bobina: "Valvula", serie: [{ de: "Auto" }], ramas: [[{ de: "MuyBajo", no: true }]] },
    ],
};

/** El valor de cada señal justo antes de evaluar un peldaño. */
export function senal(p: Programa, e: Entradas, m: Memoria, s: Senal): boolean {
    if (s === "Auto") return e.auto;
    if (s === "Bajo") return e.nivel <= p.arranque;
    if (s === "Alto") return e.nivel >= p.parada;
    if (s === "MuyBajo") return e.nivel <= MUY_BAJO;
    return m[s] === true;
}
/** Si por el contacto pasa corriente. */
export const conduce = (p: Programa, e: Entradas, m: Memoria, c: Contacto) => senal(p, e, m, c.de) !== (c.no === true);

/** Un ciclo completo. Cada bobina se ve desde el peldaño siguiente; las de más abajo conservan el valor del ciclo anterior. */
export function cicloPlc(p: Programa, e: Entradas, antes: Memoria, dt: number): Memoria {
    const m: Memoria = { ...antes, esperas: {} };
    p.peldanos.forEach((r, i) => {
        const pasa = (c: Contacto) => conduce(p, e, m, c);
        let sale = (r.serie ?? []).every(pasa) && r.ramas.some((rama) => rama.every(pasa));
        if (r.retardo) {
            const lleva = sale ? (antes.esperas?.[i] ?? 0) + dt : 0;
            m.esperas![i] = lleva;
            sale = lleva >= r.retardo - 1e-9;
        }
        m[r.bobina] = sale;
    });
    return m;
}

const numero = (x: unknown, a: number, b: number): x is number => typeof x === "number" && x >= a && x <= b;
const esContacto = (x: unknown): boolean => {
    if (typeof x !== "object" || x === null) return false;
    const c = x as Record<string, unknown>;
    return SENALES.includes(c.de as Senal) && (c.no === undefined || typeof c.no === "boolean");
};
/** Si lo guardado en el navegador es un programa que se puede correr. */
export function validarPrograma(x: unknown): x is Programa {
    if (typeof x !== "object" || x === null) return false;
    const p = x as Record<string, unknown>;
    if (!numero(p.arranque, 0, 100) || !numero(p.parada, 0, 100) || !Array.isArray(p.peldanos) || !p.peldanos.length || p.peldanos.length > TOPES.peldanos) return false;
    return p.peldanos.every((r: unknown) => {
        if (typeof r !== "object" || r === null) return false;
        const { bobina, serie = [], ramas, retardo } = r as Record<string, unknown>;
        if (!BOBINAS.includes(bobina as Bobina) || !Array.isArray(serie) || !Array.isArray(ramas) || !ramas.length || ramas.length > TOPES.ramas) return false;
        if (retardo !== undefined && !numero(retardo, 0, TOPES.retardo)) return false;
        const todos = [...serie, ...ramas.flatMap((k: unknown) => (Array.isArray(k) && k.length ? k : [null]))];
        return todos.length <= TOPES.contactos && todos.every(esContacto);
    });
}
