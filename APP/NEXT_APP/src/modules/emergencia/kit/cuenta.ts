/**
 * La cuenta del kit, sin pantalla ni reloj: entra una familia y salen las cantidades. Todo es
 *
 *     total = redondear hacia arriba (cuántos × cantidad × días × datos de la persona)
 *
 * Las cantidades vienen en fracciones para no arrastrar decimales. tests/e2e/kit-logica.spec.ts la compara con la cuenta de referencia.
 */
export type Dias = 3 | 7 | 14;
export interface Precio { clase: "A" | "B"; min: number; max: number; por: string; fuente: string; /** Cuándo se leyó, AAAA-MM-DD. */ fecha: string }
export interface Regla {
    id: string; grupo: string; unidad: string;
    /** A quién se multiplica. «hogar» vale 1; el resto son claves de `Familia`. */
    cuenta: string;
    /** Quién se descuenta porque tiene su propia regla: a quien se dializa no se le suma agua para beber. */
    resta?: string[];
    cantidad: [number, number]; porDia?: boolean;
    /** Días mínimos de esta regla, aunque se elijan menos. */
    piso?: number;
    parametros?: string[]; redondeo: [number, number]; envase?: { tamano: number; nombre: string };
    /** Si está, la regla corre solo cuando alguna de estas condiciones es verdad. */
    activa?: string[];
    /** Nada: se queda en la casa. Un número: a la mochila va lo de esos días. «todo»: va entero. «solo»: existe solo para la mochila. */
    mochila?: number | "todo" | "solo";
    prioridad: 1 | 2 | 3; precio?: Precio;
    /** La fuente nombra el objeto y no cuántos: la cantidad la pusimos nosotros. */
    decision?: boolean;
    fuentes: string[];
}
export interface Datos { version: string; reglas: Regla[]; /** Nombre y dirección. */ fuentes: Record<string, [string, string]> }
/** Cuántas personas o animales hay de cada cosa. `persona` son todas, guaguas incluidas. */
export type Familia = { dias: number; parametros?: Record<string, number> } & Record<string, number | Record<string, number> | undefined>;
/** `casa` y `mochila` quedan en null cuando falta un dato que solo sabe la persona (el flujo de su oxígeno, por ejemplo). */
export interface Fila { r: Regla; /** Para cuántas personas o animales. */ n: number; /** Los días que cubre. */ dias: number; casa: number | null; mochila: number | null }

const de = (e: Familia, k: string) => (typeof e[k] === "number" ? (e[k] as number) : 0);
export function contar(quien: string, e: Familia): number {
    if (quien === "hogar") return 1;
    if (quien === "persona_no_guagua") return de(e, "persona") - de(e, "guagua");
    if (quien === "mascota") return de(e, "gato") + de(e, "perro");
    if (quien === "guagua_polvo") return de(e, "guagua_polvo_hervido") + de(e, "guagua_polvo_desechable");
    return de(e, quien);
}
const cuantos = (r: Regla, e: Familia) => (r.activa && !r.activa.some((k) => de(e, k)) ? 0 : Math.max(0, contar(r.cuenta, e) - (r.resta ?? []).reduce((s, k) => s + contar(k, e), 0)));

export function total(r: Regla, e: Familia, dias: number, conPiso = true): number | null {
    const n = cuantos(r, e); if (!n) return 0;
    let arriba = n * r.cantidad[0] * (r.porDia ? Math.max(dias, conPiso ? (r.piso ?? 0) : 0) : 1), abajo = r.cantidad[1];
    for (const p of r.parametros ?? []) { const v = e.parametros?.[p]; if (v === undefined) return null; arriba *= Math.round(v * 1000); abajo *= 1000; }
    const [a, b] = r.redondeo;
    return (Math.ceil((arriba * b) / (abajo * a)) * a) / b;
}

export function calcular(reglas: readonly Regla[], e: Familia): Fila[] {
    return reglas.flatMap((r) => {
        const m = r.mochila, casa = m === "solo" ? 0 : total(r, e, e.dias), mochila = m === undefined ? 0 : m === "todo" ? casa : total(r, e, m === "solo" ? 1 : m, false);
        return casa === 0 && mochila === 0 ? [] : [{ r, n: cuantos(r, e), dias: r.porDia ? Math.max(e.dias, r.piso ?? 0) : e.dias, casa, mochila }];
    });
}

/** Hablan de algo que no se compra ni se guarda en la casa: salen en los trámites, no en la lista ni en la suma del agua. */
const APARTE = new Set(["agua_dialisis", "oxigeno_respaldo", "energia_concentrador"]);
export const deLista = (f: Fila) => f.casa !== 0 && !APARTE.has(f.r.id);
export const deMochila = (f: Fila) => f.mochila !== 0 && !APARTE.has(f.r.id);
export const esAgua = (f: Fila) => f.r.grupo === "agua";

/** Los litros que hay que juntar. Quien se dializa no suma agua para beber: su centro le dice cuánto. */
export const litros = (filas: readonly Fila[]) => filas.filter((f) => deLista(f) && esAgua(f)).reduce((s, f) => s + (f.casa ?? 0), 0);
export const bidones = (l: number) => Math.ceil(l / 6);
/** Un litro de agua pesa un kilo: es el único peso que se muestra. */
export const kilosDeAguaEnMochila = (filas: readonly Fila[]) => filas.filter((f) => deMochila(f) && esAgua(f)).reduce((s, f) => s + (f.mochila ?? 0), 0);

/** Lo que la persona marcó: cuánto tenía de cada cosa. Se guarda la cantidad y no un «sí»: si después son más o eligen más días, lo que hay deja de alcanzar. */
export type Tengo = Readonly<Record<string, number>>;
/** Lo marcado sin una cantidad conocida («los que usa hoy»). */
export const TODO = -1;
export function loTiene(f: Fila, t: Tengo): boolean { const h = t[f.r.id]; return h !== undefined && (h === TODO || f.casa === null || h >= f.casa); }
/** Para cuántos días alcanza lo marcado de una fila que se gasta por día. */
export function alcanza(f: Fila, t: Tengo): number { const h = t[f.r.id] ?? 0; return h === TODO ? f.dias : f.casa ? Math.floor((h * f.dias) / f.casa + 1e-9) : 0; }

/** Los precios se leen una vez: pasado este plazo ya no dicen nada y no se muestran. */
export const VIGENCIA_DIAS = 60;
export const vigente = (p: Precio, hoy: string) => (Date.parse(hoy) - Date.parse(p.fecha)) / 86_400_000 <= VIGENCIA_DIAS;
