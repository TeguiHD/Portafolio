/**
 * De lo que dijo cada fuente a lo que ve la persona. Lo hace un paso aparte (scripts/mundo/cortes.mts): leer los archivos grandes dentro de la web
 * le quitaría memoria a todo el sitio. Una fuente que falla deja lo anterior con su hora; pasado su plazo se dice que no contesta, nunca «sin cortes».
 */
import { createHash } from "node:crypto";
import type { Minuto } from "../tipos";
import { CAUSA, donde, ESTADO, quien } from "./frases";
import type { Corte, Fuente } from "./tipos";
import type { CorteDicho, CorteMundo, Cortes } from "./tipos-mundo";
import { sucesos, type Suceso } from "./une";

/** Lo que se guarda de cada fuente entre una vuelta y la siguiente. */
export interface Guardada { leido: Minuto; /** Última vez que su lista cambió de verdad. */ cambio: Minuto | null; huella: string; cortes: Corte[] }
export type Guardado = Record<string, Guardada>;

/** Tres veces el ritmo de la fuente, y nunca menos de una hora: es la misma regla de las otras capas del mundo. */
export const plazo = (f: Pick<Fuente, "cada">) => Math.max(60, 3 * f.cada);
export const toca = (f: Pick<Fuente, "cada">, g: Guardada | undefined, ahora: Minuto) => !g || ahora - g.leido >= f.cada - 1;

const huellaDe = (l: readonly Corte[]) => createHash("sha256").update(JSON.stringify([...l].sort((a, b) => (a.id < b.id ? -1 : 1)))).digest("base64url").slice(0, 22);
/** La primera lectura no prueba que la lista esté viva, salvo que la propia fuente le ponga hora. */
export function anota(antes: Guardada | undefined, cortes: Corte[], generado: Minuto | null, ahora: Minuto): Guardada {
    const huella = huellaDe(cortes), deLaFuente = generado !== null && generado <= ahora + 5 ? generado : null;
    const masNuevo = cortes.reduce<Minuto | null>((m, c) => (c.avisado !== null && c.avisado <= ahora + 5 && (m === null || c.avisado > m) ? c.avisado : m), null);
    const cambio = !antes ? masNuevo ?? deLaFuente : antes.huella !== huella ? ahora : antes.cambio;
    return { leido: ahora, cambio, huella, cortes };
}

/** Pasos de la cordillera: más al oeste que cualquier otro límite argentino y al sur del punto donde se juntan los tres países. Las rutas lo dicen en su tramo. */
const LIMITE = /\bl(?:te|[ií]mite)\.? con chile\b/i;
const conChile = (c: Corte) => (c.fuente === "ar-pasos" && c.puntos.length > 0 && c.puntos[0]![0] < -67 && c.puntos[0]![1] < -22.8) || (c.fuente === "ar-rutas" && LIMITE.test(c.detalle));
const tramo = (c: Corte) => (c.fuente === "ar-rutas" ? c.detalle.replace(LIMITE, "límite con Chile").split(". ")[0]!.replace(/ - /g, " a ").slice(0, 100) : "");
const DE_OBRA = new Set(["obra", "evento", "temporada"]);
const RANGO = { cortado: 0, sentido: 1, restringido: 2, parcial: 3, abierto: 4 } as const;
/** Lo que se muestra como mucho. Si alguna vez hay más, se cuenta y se dice. */
export const TOPE = 400;

function dicho(s: Suceso, ahora: Minuto, nombre: (f: string) => string): CorteDicho {
    const { c } = s, t = [c.avisado, c.desde].find((x) => x !== null && x <= ahora + 5) ?? null;
    return {
        id: `${c.fuente}:${c.id}`, e: c.estado === "cortado" || c.estado === "sentido" ? "cerrado" : "a-medias",
        titulo: `${s.vigencia === "ahora" ? ESTADO[c.estado] : `Se informó que ${ESTADO[c.estado].toLowerCase()}`}: ${c.causa ? CAUSA[c.causa] : "sin causa informada"}`,
        lugar: donde(c), de: quien(s, nombre), t, pais: c.pais, enlace: c.enlace,
        nota: [s.vigencia === "callado" && "La fuente lleva más de un día sin mover su lista: no sabemos si sigue.", c.programado && "Es un corte programado: nadie avisó si empezó.", c.porHoras && "Solo a ciertas horas."].filter(Boolean).join(" "),
    };
}
function deSuceso(s: Suceso, ahora: Minuto, nombre: (f: string) => string): CorteMundo {
    const [lo, la] = s.c.puntos[Math.floor(s.c.puntos.length / 2)]!, red = (x: number) => Math.round(x * 1e4) / 1e4;
    return { ...dicho(s, ahora, nombre), la: red(la), lo: red(lo) };
}

export function junta(fuentes: readonly Fuente[], g: Guardado, ahora: Minuto): Cortes {
    const vivas = fuentes.filter((f) => g[f.id] && ahora - g[f.id]!.leido <= plazo(f)), nombre = (id: string) => fuentes.find((f) => f.id === id)?.nombre ?? id;
    const cortes = vivas.flatMap((f) => g[f.id]!.cortes), cambio = (id: string) => g[id]?.cambio ?? null, todos = sucesos(cortes, ahora, cambio);
    // Se juntan aparte: si no, el tramo que llega al límite queda dentro del corte de más atrás de la misma ruta y deja de nombrar a Chile.
    const haciaChile = sucesos(cortes.filter((c) => conChile(c) && !(c.causa !== null && DE_OBRA.has(c.causa))), ahora, cambio);
    // Por una salida cerrada igual se pasa, y las obras son ocho de cada diez avisos: las dos cosas se cuentan, pero no tapan lo que pasó hoy.
    const obras = todos.filter((s) => s.c.causa !== null && DE_OBRA.has(s.c.causa)), resto = todos.filter((s) => !obras.includes(s) && !s.c.parte), conLugar = resto.filter((s) => s.c.puntos.length > 0);
    const lista = conLugar.map((s) => ({ s, x: deSuceso(s, ahora, nombre) })).sort((a, b) => Number(b.s.vigencia === "ahora") - Number(a.s.vigencia === "ahora") || RANGO[a.s.c.estado] - RANGO[b.s.c.estado] || Number(!a.s.c.via) - Number(!b.s.c.via) || (b.x.t ?? 0) - (a.x.t ?? 0)).map((y) => y.x);
    return {
        hecho: ahora, hasta: vivas.length ? Math.max(...vivas.map((f) => g[f.id]!.leido)) : null, miradas: vivas.length, paises: [...new Set(vivas.map((f) => f.pais))].sort(),
        caidas: fuentes.filter((f) => !vivas.includes(f)).map((f) => f.nombre), cerrados: lista.filter((x) => x.e === "cerrado").length, aMedias: lista.filter((x) => x.e === "a-medias").length,
        obras: obras.length, sinLugar: resto.length - conLugar.length, lista: lista.slice(0, TOPE),
        aChile: haciaChile.sort((a, b) => RANGO[a.c.estado] - RANGO[b.c.estado]).slice(0, 20).map((s) => { const d = dicho(s, ahora, nombre), x = tramo(s.c); return { ...d, lugar: x ? `${d.lugar}, ${x}` : d.lugar }; }),
    };
}
