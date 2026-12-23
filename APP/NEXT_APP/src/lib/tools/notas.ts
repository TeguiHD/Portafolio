/**
 * Notas chilenas, del 1,0 al 7,0. Un puntaje se pasa a nota con dos rectas que se juntan en la nota de aprobación: desde 0
 * puntos hasta el puntaje de exigencia y desde ahí hasta el máximo. El promedio pondera lo que ya tiene nota y dice cuánto
 * falta sacar en lo pendiente.
 */
export type Corte = "aproximar" | "truncar";
export interface Escala {
    /** Puntaje máximo de la prueba. */
    maximo: number;
    /** Porcentaje del puntaje que da la nota de aprobación. */
    exigencia: number;
    minima: number; aprobacion: number; maxima: number;
    /** 3,95: 4,0 si se aproxima; 3,9 si se corta. */
    corte: Corte;
}
export const ESCALA: Escala = { maximo: 30, exigencia: 60, minima: 1, aprobacion: 4, maxima: 7, corte: "aproximar" };
export const LIMITES = { maximo: 500, filas: 1000, evaluaciones: 30, nombre: 60 } as const;

/** Deja un decimal. El 1e-7 corrige los números que el computador guarda un pelo más abajo (3,95 es 3,9499999…). */
export const cortar = (n: number, corte: Corte) => Math.floor(n * 10 + (corte === "aproximar" ? 0.5 : 0) + 1e-7) / 10;

export function problemaDeEscala(e: Escala): string | null {
    if (!(e.maximo > 0)) return "Escribe el puntaje máximo de la prueba.";
    if (e.maximo > LIMITES.maximo) return `El puntaje máximo puede llegar a ${LIMITES.maximo}.`;
    if (!(e.exigencia >= 1 && e.exigencia <= 99)) return "La exigencia va de 1 % a 99 %.";
    if (!(e.minima < e.aprobacion && e.aprobacion < e.maxima)) return "La nota de aprobación tiene que quedar entre la mínima y la máxima.";
    return null;
}

/** La nota de un puntaje, sin cortar decimales. */
export function notaExacta(puntaje: number, e: Escala): number {
    const p = Math.min(Math.max(puntaje, 0), e.maximo), quiebre = (e.maximo * e.exigencia) / 100;
    return p < quiebre ? e.minima + ((e.aprobacion - e.minima) * p) / quiebre : e.aprobacion + ((e.maxima - e.aprobacion) * (p - quiebre)) / (e.maximo - quiebre);
}
export const notaDe = (puntaje: number, e: Escala) => cortar(notaExacta(puntaje, e), e.corte);

export interface Fila { puntaje: number; nota: number }
/** Todos los puntajes con su nota, de menor a mayor. Si con ese paso son demasiadas filas, avanza de más en más. */
export function tabla(e: Escala, paso: number): Fila[] {
    let salto = paso; while (e.maximo / salto > LIMITES.filas) salto *= 2;
    const filas: Fila[] = [], n = Math.floor(e.maximo / salto + 1e-9);
    for (let i = 0; i <= n; i++) { const puntaje = Math.round(i * salto * 100) / 100; filas.push({ puntaje, nota: notaDe(puntaje, e) }); }
    if (filas.at(-1)!.puntaje < e.maximo) filas.push({ puntaje: e.maximo, nota: notaDe(e.maximo, e) });
    return filas;
}
/** El puntaje más bajo de la tabla que alcanza esa nota, o null si ninguno llega. */
export const puntajePara = (nota: number, filas: Fila[]) => filas.find((f) => f.nota >= nota - 1e-9)?.puntaje ?? null;

export interface Evaluacion { id: string; nombre: string; nota: number | null; peso: number | null }
export interface Ramo {
    /** Promedio de lo que ya tiene nota, sin cortar; null si no hay ninguna. */
    parcial: number | null;
    /** Parte del ramo que falta (0 a 1). */
    falta: number;
    /** Nota final sin cortar cuando ya no falta nada. */
    final: number | null;
    /** Lo que suman las ponderaciones escritas, en %. */
    suma: number;
    /** Con esta nota en todo lo que falta, así queda el ramo (sin cortar). */
    con: (nota: number) => number;
}
/** Junta las evaluaciones. Con ponderaciones que suman menos de 100, el resto cuenta como pendiente; si pasan de 100, no hay cálculo. */
export function calcularRamo(evaluaciones: Evaluacion[], iguales: boolean): Ramo | { problema: string } {
    const usadas = evaluaciones.map((x) => ({ nota: x.nota, peso: iguales ? 1 : x.peso ?? 0 })).filter((x) => x.peso > 0);
    if (!usadas.length) return { problema: iguales ? "Agrega al menos una evaluación." : "Escribe cuánto vale cada evaluación." };
    const suma = usadas.reduce((s, x) => s + x.peso, 0), total = iguales ? suma : 100;
    if (suma > total + 1e-6) return { problema: `Las ponderaciones suman ${suma.toLocaleString("es-CL", { maximumFractionDigits: 1 })} %: tienen que llegar a 100 %.` };
    const conNota = usadas.filter((x) => x.nota !== null), pesoListo = conNota.reduce((s, x) => s + x.peso, 0), puntos = conNota.reduce((s, x) => s + x.nota! * x.peso, 0);
    const falta = Math.max(0, total - pesoListo) / total, listo = falta < 1e-9;
    const con = (nota: number) => (puntos + nota * (total - pesoListo)) / total;
    return { parcial: pesoListo ? puntos / pesoListo : null, falta: listo ? 0 : falta, final: listo ? puntos / total : null, suma: iguales ? 100 : suma, con };
}
/** La nota más baja (con un decimal) que hay que promediar en lo que falta para terminar con `meta`; null si ni la máxima alcanza. */
export function necesaria(r: Ramo, meta: number, e: Pick<Escala, "minima" | "maxima" | "corte">): number | null {
    for (let d = Math.round(e.minima * 10); d <= Math.round(e.maxima * 10); d++) if (cortar(r.con(d / 10), e.corte) >= meta - 1e-9) return d / 10;
    return null;
}
/** «55» escrito de corrido es un 5,5, como se dicta una nota. */
export const notaEscrita = (n: number | null, maxima: number) => (n !== null && n > maxima && n <= maxima * 10 ? Math.round(n) / 10 : n);

/** Lo que se guarda en el equipo. Devuelve null si alguien lo cambió a mano y ya no calza. */
export interface Guardado { evaluaciones: Evaluacion[]; iguales: boolean; meta: number }
export function leerGuardado(t: string | null): Guardado | null {
    try {
        const d = JSON.parse(t ?? "") as Guardado, num = (x: unknown, max: number) => x === null || (typeof x === "number" && x >= 0 && x <= max);
        if (!Array.isArray(d.evaluaciones) || !d.evaluaciones.length || d.evaluaciones.length > LIMITES.evaluaciones || typeof d.iguales !== "boolean" || typeof d.meta !== "number" || !(d.meta >= 0 && d.meta <= 100)) return null;
        if (!d.evaluaciones.every((x) => /^e\d{1,4}$/.test(x.id) && typeof x.nombre === "string" && x.nombre.length <= LIMITES.nombre && num(x.nota, 100) && num(x.peso, 100))) return null;
        return { evaluaciones: d.evaluaciones.map(({ id, nombre, nota, peso }) => ({ id, nombre, nota, peso })), iguales: d.iguales, meta: d.meta };
    } catch { return null; }
}
