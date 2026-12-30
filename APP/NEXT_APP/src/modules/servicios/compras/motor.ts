/**
 * El sistema de compras de muestra: tres puestos, un tope al mes y un registro. Las reglas viven aquí y no en los botones:
 * quien no puede hacer algo no lo hace aunque la pantalla se lo ofrezca. Todo es inventado y nada sale del navegador.
 */
export type Puesto = "taller" | "jefatura" | "bodega";
export type Estado = "espera" | "aprobado" | "parcial" | "recibido" | "rechazado";
export interface Articulo { id: string; nombre: string; precio: number; minimo: number }
export interface Pedido { folio: number; articulo: string; cuantos: number; para: string; estado: Estado; recibidos: number; motivo?: string }
export interface Paso { n: number; hora: string; quien: Puesto; que: string }
export interface Sistema { pedidos: Pedido[]; stock: Record<string, number>; gastado: number; pasos: Paso[] }
export type Accion =
    | { que: "pedir"; articulo: string; cuantos: number; para: string }
    | { que: "aprobar"; folio: number }
    | { que: "rechazar"; folio: number; motivo: string }
    | { que: "recibir"; folio: number; cuantos: number };
/** `no` dice por qué no se hizo; `dice` y `sigue`, qué pasó y a quién le toca ahora. */
export type Resultado = { ok: true; sistema: Sistema; dice: string; sigue?: Puesto } | { ok: false; no: string };

export const PUESTOS: Record<Puesto, { nombre: string; persona: string }> = {
    taller: { nombre: "Taller", persona: "Camila" }, jefatura: { nombre: "Jefatura", persona: "Rodrigo" }, bodega: { nombre: "Bodega", persona: "Paz" },
};
export const ARTICULOS: readonly Articulo[] = [
    { id: "guantes", nombre: "Guantes de cuero", precio: 6_490, minimo: 10 },
    { id: "discos", nombre: "Discos de corte", precio: 1_890, minimo: 30 },
    { id: "taladro", nombre: "Taladro percutor", precio: 89_990, minimo: 1 },
    { id: "cable", nombre: "Extensión de 20 m", precio: 24_990, minimo: 3 },
];
export const TOPE_MES = 600_000, MAXIMO = 200;
const PUEDE: Record<Accion["que"], Puesto> = { pedir: "taller", aprobar: "jefatura", rechazar: "jefatura", recibir: "bodega" };
export const articulo = (id: string): Articulo | undefined => ARTICULOS.find((a) => a.id === id);
export const total = (p: Pick<Pedido, "articulo" | "cuantos">): number => (articulo(p.articulo)?.precio ?? 0) * p.cuantos;
export const pesos = (n: number): string => `$${Math.round(n).toLocaleString("es-CL")}`;

export const inicio = (): Sistema => ({
    pedidos: [
        { folio: 118, articulo: "taladro", cuantos: 3, para: "Montaje de la bodega nueva", estado: "espera", recibidos: 0 },
        { folio: 117, articulo: "discos", cuantos: 40, para: "Reponer lo de la semana", estado: "aprobado", recibidos: 0 },
        { folio: 116, articulo: "guantes", cuantos: 12, para: "Dos personas nuevas", estado: "recibido", recibidos: 12 },
    ],
    stock: { guantes: 21, discos: 8, taladro: 1, cable: 5 },
    gastado: 153_480,
    pasos: [
        { n: 4, hora: "9:12", quien: "taller", que: "pidió 3 × taladro percutor, pedido 118" },
        { n: 3, hora: "9:05", quien: "jefatura", que: "aprobó el pedido 117" },
        { n: 2, hora: "8:50", quien: "taller", que: "pidió 40 × discos de corte, pedido 117" },
        { n: 1, hora: "8:31", quien: "bodega", que: "recibió 12 del pedido 116" },
    ],
});

const cuenta = (n: number) => Number.isInteger(n) && n > 0;
/** Aplica una acción como `quien`. Nunca cambia el sistema que recibe. */
export function aplica(s: Sistema, quien: Puesto, a: Accion, hora: string): Resultado {
    if (PUEDE[a.que] !== quien) return { ok: false, no: `Eso lo hace ${PUESTOS[PUEDE[a.que]].nombre}.` };
    const con = (cambio: Partial<Sistema>, que: string, dice: string, sigue?: Puesto): Resultado =>
        ({ ok: true, dice, sigue, sistema: { ...s, ...cambio, pasos: [{ n: (s.pasos[0]?.n ?? 0) + 1, hora, quien, que }, ...s.pasos] } });
    if (a.que === "pedir") {
        const que = articulo(a.articulo), para = a.para.trim();
        if (!que) return { ok: false, no: "Elige un artículo." };
        if (!cuenta(a.cuantos) || a.cuantos > MAXIMO) return { ok: false, no: `La cantidad va de 1 a ${MAXIMO}.` };
        if (!para) return { ok: false, no: "Falta decir para qué es." };
        const folio = Math.max(0, ...s.pedidos.map((p) => p.folio)) + 1;
        return con({ pedidos: [{ folio, articulo: que.id, cuantos: a.cuantos, para, estado: "espera", recibidos: 0 }, ...s.pedidos] }, `pidió ${a.cuantos} × ${que.nombre.toLowerCase()}, pedido ${folio}`, `Pedido ${folio} enviado.`, "jefatura");
    }
    const p = s.pedidos.find((x) => x.folio === a.folio);
    if (!p) return { ok: false, no: "Ese pedido no existe." };
    const queda = (cambio: Partial<Pedido>) => s.pedidos.map((x) => (x === p ? { ...x, ...cambio } : x));
    if (a.que === "recibir") {
        if (p.estado !== "aprobado" && p.estado !== "parcial") return { ok: false, no: "Ese pedido no está aprobado." };
        const falta = p.cuantos - p.recibidos;
        if (!cuenta(a.cuantos) || a.cuantos > falta) return { ok: false, no: falta === 1 ? "Falta 1 por llegar." : `Faltan ${falta} por llegar: anota de 1 a ${falta}.` };
        const recibidos = p.recibidos + a.cuantos, listo = recibidos === p.cuantos;
        return con({ pedidos: queda({ recibidos, estado: listo ? "recibido" : "parcial" }), stock: { ...s.stock, [p.articulo]: (s.stock[p.articulo] ?? 0) + a.cuantos } },
            `recibió ${a.cuantos} del pedido ${p.folio}`, listo ? `Pedido ${p.folio} completo.` : `${falta - a.cuantos === 1 ? "Queda" : "Quedan"} ${falta - a.cuantos} por llegar del pedido ${p.folio}.`, listo ? "taller" : undefined);
    }
    if (p.estado !== "espera") return { ok: false, no: "Ese pedido ya se respondió." };
    if (a.que === "rechazar") {
        const motivo = a.motivo.trim();
        if (!motivo) return { ok: false, no: "Falta el motivo: Taller lo va a leer." };
        return con({ pedidos: queda({ estado: "rechazado", motivo }) }, `rechazó el pedido ${p.folio}`, `Pedido ${p.folio} rechazado.`, "taller");
    }
    const costo = total(p), libre = TOPE_MES - s.gastado;
    if (costo > libre) return { ok: false, no: `Cuesta ${pesos(costo)} y este mes quedan ${pesos(libre)}.` };
    return con({ pedidos: queda({ estado: "aprobado" }), gastado: s.gastado + costo }, `aprobó el pedido ${p.folio}`, `Pedido ${p.folio} aprobado.`, "bodega");
}

/** Lo que espera respuesta de cada puesto: la cifra que acompaña a su nombre. */
export const pendientes = (s: Sistema, quien: Puesto): number =>
    quien === "jefatura" ? s.pedidos.filter((p) => p.estado === "espera").length : quien === "bodega" ? s.pedidos.filter((p) => p.estado === "aprobado" || p.estado === "parcial").length : 0;
export const diceEstado = (p: Pedido): string =>
    p.estado === "espera" ? "Espera a Jefatura" : p.estado === "aprobado" ? "Aprobado, por llegar" : p.estado === "parcial" ? `Llegaron ${p.recibidos} de ${p.cuantos}` : p.estado === "recibido" ? "Recibido" : `Rechazado: ${p.motivo ?? ""}`;
