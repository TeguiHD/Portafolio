import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getSecretKey } from "../secure-token";

/**
 * La sesión del amigo secreto: una cookie firmada, sin tabla de sesiones (como el portal de /cotizacion).
 * Una cookie admite un solo `Path` y `cookies().set` guarda una por nombre, así que son dos nombres con el mismo valor:
 * una para las páginas y otra para la API.
 */
export const COOKIES_AMIGO = [
    { nombre: "as_pag", ruta: "/amigo-secreto" },
    { nombre: "as_api", ruta: "/api/amigo-secreto" },
] as const;
const DURACION = 60 * 60 * 24 * 400; // el máximo que aceptan los navegadores; los grupos viven como mucho 13 meses
const MAXIMO_ENTRADAS = 12;

/** Una participación en este navegador: como participante (su id) o como organizador (su secreto, para rehacer los enlaces). */
export type Entrada = { g: string; m: string } | { g: string; o: string };
/** `nav` identifica a este navegador (al azar, no sale de la IP): sirve para decir «tu enlace también se abrió desde otro navegador». */
export interface SesionAmigo { nav: string; entradas: Entrada[] }

const firma = (cuerpo: string) => createHmac("sha256", getSecretKey()).update(`amigo-secreto.v1.${cuerpo}`).digest();

export function firmar(s: SesionAmigo): string {
    const cuerpo = Buffer.from(JSON.stringify(s)).toString("base64url");
    return `${cuerpo}.${firma(cuerpo).toString("base64url")}`;
}

function esEntrada(e: unknown): e is Entrada {
    if (typeof e !== "object" || e === null) return false;
    const x = e as Record<string, unknown>;
    return typeof x.g === "string" && (typeof x.m === "string") !== (typeof x.o === "string");
}

export function verificar(valor: string | undefined): SesionAmigo | null {
    if (!valor) return null;
    const partes = valor.split(".");
    if (partes.length !== 2 || !partes[0] || !partes[1]) return null;
    const dada = Buffer.from(partes[1], "base64url");
    const buena = firma(partes[0]);
    if (dada.length !== buena.length || !timingSafeEqual(dada, buena)) return null;
    try {
        const s = JSON.parse(Buffer.from(partes[0], "base64url").toString("utf8")) as unknown;
        if (typeof s !== "object" || s === null) return null;
        const { nav, entradas } = s as Record<string, unknown>;
        if (typeof nav !== "string" || !Array.isArray(entradas) || !entradas.every(esEntrada)) return null;
        return { nav, entradas: entradas.slice(0, MAXIMO_ENTRADAS) };
    } catch {
        return null;
    }
}

/** Una sesión sin participaciones todavía, con el identificador de este navegador. */
export function sesionNueva(): SesionAmigo {
    return { nav: randomBytes(16).toString("base64url"), entradas: [] };
}

const mismoPapel = (a: Entrada, b: Entrada) => a.g === b.g && ("o" in a) === ("o" in b);

/**
 * La sesión con una entrada más, primero la más reciente. En un mismo grupo queda una entrada por papel: si dos
 * personas comparten teléfono, entra la última que abrió su enlace (la otra vuelve a abrir el suyo).
 */
export function conEntrada(s: SesionAmigo | null, e: Entrada): SesionAmigo {
    const base = s ?? sesionNueva();
    return { nav: base.nav, entradas: [e, ...base.entradas.filter((x) => !mismoPapel(x, e))].slice(0, MAXIMO_ENTRADAS) };
}

/** La sesión sin ese grupo («Salir de este navegador», o un grupo que ya no existe). */
export function sinGrupo(s: SesionAmigo, grupo: string): SesionAmigo {
    return { nav: s.nav, entradas: s.entradas.filter((e) => e.g !== grupo) };
}

/** La sesión sin la entrada de participante de ese grupo: «No soy …» de quien organiza, que sigue como organizador. */
export function sinParticipante(s: SesionAmigo, grupo: string): SesionAmigo {
    return { nav: s.nav, entradas: s.entradas.filter((e) => !(e.g === grupo && "m" in e)) };
}

// next/headers se carga al usarlo: las pruebas de lógica importan este módulo fuera de Next.
export async function leerSesion(): Promise<SesionAmigo | null> {
    const { cookies } = await import("next/headers");
    const almacen = await cookies();
    for (const c of COOKIES_AMIGO) {
        const s = verificar(almacen.get(c.nombre)?.value);
        if (s) return s;
    }
    return null;
}

export async function guardarSesion(s: SesionAmigo): Promise<void> {
    const { cookies } = await import("next/headers");
    const almacen = await cookies();
    const valor = firmar(s);
    for (const c of COOKIES_AMIGO) {
        // «lax» para que el enlace funcione al abrirlo desde WhatsApp.
        almacen.set(c.nombre, valor, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: c.ruta, maxAge: DURACION });
    }
}
