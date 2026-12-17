import type { SlugJuego } from "@/lib/juegos";

/**
 * El marcador y la partida en curso de cada juego propio, en el navegador. Sin DOM: el almacenamiento se inyecta (en la
 * página, almacenSeguro(); en las pruebas, un Map). Si el navegador no deja guardar (Safari privado, cookies
 * bloqueadas, espacio lleno), se juega igual: solo no queda guardado.
 *
 * Claves: juegos:<slug>:marcador → { v: 1, cuentas: { [clave]: Cuenta } }, y juegos:<slug>:partida → el estado del juego.
 * La clave de una cuenta es el nivel, o modo:nivel en el Gato.
 */
export type Resultado = "ganada" | "perdida" | "empate";
export interface Cuenta { ganadas: number; perdidas: number; empates: number }
export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void }

const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };
const CAMPO: Record<Resultado, keyof Cuenta> = { ganada: "ganadas", perdida: "perdidas", empate: "empates" };
const claveDe = (juego: SlugJuego, que: "marcador" | "partida") => `juegos:${juego}:${que}`;

/** localStorage si el navegador lo deja usar; null si no. Cada lectura y escritura queda protegida. */
export function almacenSeguro(): Almacen | null {
    try {
        const s = window.localStorage;
        s.setItem("juegos:prueba", "1");
        s.removeItem("juegos:prueba");
        return s;
    } catch {
        return null;
    }
}

function leer(a: Almacen | null, k: string): unknown {
    if (!a) return null;
    try {
        const texto = a.getItem(k);
        return texto === null ? null : JSON.parse(texto);
    } catch {
        return null;
    }
}

function escribir(a: Almacen | null, k: string, valor: unknown): void {
    if (!a) return;
    try {
        a.setItem(k, JSON.stringify(valor));
    } catch {
        // Lleno o bloqueado: la partida sigue, sin guardar.
    }
}

const esConteo = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
function esCuenta(x: unknown): x is Cuenta {
    if (typeof x !== "object" || x === null) return false;
    const c = x as Record<string, unknown>;
    return esConteo(c.ganadas) && esConteo(c.perdidas) && esConteo(c.empates);
}

function cuentas(a: Almacen | null, juego: SlugJuego): Record<string, unknown> {
    const m = leer(a, claveDe(juego, "marcador"));
    if (typeof m !== "object" || m === null || (m as { v?: unknown }).v !== 1) return {};
    const c = (m as { cuentas?: unknown }).cuentas;
    return typeof c === "object" && c !== null ? (c as Record<string, unknown>) : {};
}

export function leerMarcador(a: Almacen | null, juego: SlugJuego, clave: string): Cuenta {
    const c = cuentas(a, juego)[clave];
    return esCuenta(c) ? { ganadas: c.ganadas, perdidas: c.perdidas, empates: c.empates } : { ...VACIA };
}

/** Suma un resultado. Relee el marcador justo antes: si otra pestaña sumó mientras tanto, no se pisa. */
export function sumarResultado(a: Almacen | null, juego: SlugJuego, clave: string, r: Resultado): Cuenta {
    const todas = cuentas(a, juego);
    const actual = leerMarcador(a, juego, clave);
    const nueva = { ...actual, [CAMPO[r]]: actual[CAMPO[r]] + 1 };
    escribir(a, claveDe(juego, "marcador"), { v: 1, cuentas: { ...todas, [clave]: nueva } });
    return nueva;
}

export function guardarEstado<T>(a: Almacen | null, juego: SlugJuego, estado: T): void {
    escribir(a, claveDe(juego, "partida"), estado);
}

export function leerEstado<T>(a: Almacen | null, juego: SlugJuego, valido: (x: unknown) => x is T): T | null {
    const e = leer(a, claveDe(juego, "partida"));
    return e !== null && valido(e) ? e : null;
}
