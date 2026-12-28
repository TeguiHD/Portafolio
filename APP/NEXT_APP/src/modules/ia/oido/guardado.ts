import { sanearRatos, type Rato } from "./bitacora";
import { esPropio, sanearPropios, type Propio } from "./propio";
import { MODOS, sonido, SONIDOS, type Eleccion, type Fineza } from "./oido";

/** Lo que «Oído» recuerda en este navegador: cómo se dejó puesto y lo que anotó. No sale de aquí. */
export const TIEMPOS = [["15", "15 minutos"], ["30", "30 minutos"], ["60", "1 hora"], ["120", "2 horas"], ["240", "4 horas"], ["480", "8 horas"], ["siempre", "Hasta que lo apague"], ["horario", "Todos los días, a una hora"]] as const;
export type Tiempo = (typeof TIEMPOS)[number][0];
export interface Ajustes { sonidos: Eleccion; fineza: Fineza; tiempo: Tiempo; desde: string; hasta: string; trozos: boolean; notificar: boolean }
export interface Anotado { id: string; clave: string; /** Solo en los sonidos propios. */ nombre?: string; /** Cuándo empezó, en milisegundos. */ t: number; /** Segundos. */ dura: number }

export const AJUSTES_BASE: Ajustes = { sonidos: MODOS[0].sonidos, fineza: "normal", tiempo: "siempre", desde: "22:00", hasta: "07:00", trozos: false, notificar: false };
const AJUSTES = "oido-ajustes", REGISTRO = "oido-registro", RATOS = "oido-ratos", PROPIOS = "oido-propios", HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lo guardado puede ser de una versión vieja o estar roto: cada dato se revisa y lo que no sirve vuelve a la base. */
export function sanearAjustes(x: unknown): Ajustes {
    const g = (typeof x === "object" && x ? x : {}) as Partial<Record<keyof Ajustes, unknown>>, b = AJUSTES_BASE;
    const s = typeof g.sonidos === "object" && g.sonidos ? Object.fromEntries(SONIDOS.flatMap((q) => { const v = (g.sonidos as Record<string, unknown>)[q.clave]; return v === "avisar" || v === "anotar" ? [[q.clave, v]] : []; })) as Eleccion : b.sonidos;
    return {
        sonidos: Object.keys(s).length ? s : b.sonidos, fineza: g.fineza === "menos" || g.fineza === "mas" ? g.fineza : "normal",
        tiempo: TIEMPOS.find(([v]) => v === g.tiempo)?.[0] ?? b.tiempo, desde: typeof g.desde === "string" && HORA.test(g.desde) ? g.desde : b.desde, hasta: typeof g.hasta === "string" && HORA.test(g.hasta) ? g.hasta : b.hasta,
        trozos: g.trozos === true, notificar: g.notificar === true,
    };
}
export function sanearRegistro(x: unknown): Anotado[] {
    return Array.isArray(x) ? x.filter((a): a is Anotado => typeof a?.id === "string" && (!!sonido(a.clave) || (esPropio(a.clave) && typeof a.nombre === "string")) && Number.isFinite(a.t) && Number.isFinite(a.dura)).slice(0, 1000) : [];
}
const leer = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const poner = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* Sin espacio o en modo privado: se sigue sin recordar. */ } };
export const leerAjustes = () => sanearAjustes(leer(AJUSTES));
export const guardarAjustes = (a: Ajustes) => poner(AJUSTES, a);
export const leerRegistro = () => sanearRegistro(leer(REGISTRO));
export const guardarRegistro = (l: Anotado[]) => poner(REGISTRO, l);
export const leerRatos = () => sanearRatos(leer(RATOS));
export const guardarRatos = (l: Rato[]) => poner(RATOS, l);
export const leerPropios = () => sanearPropios(leer(PROPIOS));
export const guardarPropios = (l: Propio[]) => poner(PROPIOS, l);

/** Para abrir en una planilla: con punto y coma, como la espera Excel en español. */
export const aPlanilla = (cabeza: string[], filas: string[][]) => `\uFEFF${[cabeza, ...filas].map((f) => f.map((c) => (/[;"\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(";")).join("\r\n")}\r\n`;
