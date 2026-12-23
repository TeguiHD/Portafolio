import type { SlugJuego } from "@/lib/juegos";

/**
 * El marcador y la partida en curso de cada juego propio, en el navegador. Sin DOM: el almacenamiento se inyecta (en la
 * página, almacenSeguro(); en las pruebas, un Map). Si el navegador no deja guardar (Safari privado, cookies
 * bloqueadas, espacio lleno), se juega igual: lo que no se pudo guardar queda en memoria mientras dure la visita, así el
 * marcador sigue contando, y se pierde al cerrar la pestaña.
 *
 * Claves: juegos:<slug>:marcador → { v: 1, cuentas: { [clave]: Cuenta } }, y juegos:<slug>:partida → el estado del juego.
 * La clave de una cuenta es el nivel, o modo:nivel en el Gato. Los juegos de un jugador (Buscaminas, Sudoku) guardan
 * además juegos:<slug>:tiempos → { v: 1, mejores: { [clave]: segundos } }.
 */
export type Resultado = "ganada" | "perdida" | "empate";
export interface Cuenta { ganadas: number; perdidas: number; empates: number }
export interface Almacen { getItem(k: string): string | null; setItem(k: string, v: string): void }

const VACIA: Cuenta = { ganadas: 0, perdidas: 0, empates: 0 };
const CAMPO: Record<Resultado, keyof Cuenta> = { ganada: "ganadas", perdida: "perdidas", empate: "empates" };
const claveDe = (juego: SlugJuego, que: "marcador" | "partida" | "tiempos") => `juegos:${juego}:${que}`;

/**
 * localStorage si el navegador deja leerlo; null si no. Con el espacio lleno se puede leer aunque no escribir: así vuelve
 * lo guardado antes. Cada lectura y escritura queda protegida.
 */
export function almacenSeguro(obtener: () => Storage = () => window.localStorage): Almacen | null {
    try {
        const s = obtener();
        s.getItem("juegos:prueba");
        return s;
    } catch {
        return null;
    }
}

// Lo que no se pudo guardar, por almacén (sin almacén, uno solo para la visita). Manda sobre lo guardado: es más nuevo.
const SIN_ALMACEN = {};
const memorias = new WeakMap<object, Map<string, string>>();
function memoria(a: Almacen | null): Map<string, string> {
    const k = a ?? SIN_ALMACEN;
    let m = memorias.get(k);
    if (!m) memorias.set(k, (m = new Map()));
    return m;
}

function leer(a: Almacen | null, k: string): unknown {
    let texto = memoria(a).get(k) ?? null;
    try {
        if (texto === null && a) texto = a.getItem(k);
        return texto === null ? null : JSON.parse(texto);
    } catch {
        return null;
    }
}

function escribir(a: Almacen | null, k: string, valor: unknown): void {
    const texto = JSON.stringify(valor);
    if (a) {
        try {
            a.setItem(k, texto);
            memoria(a).delete(k);
            return;
        } catch {
            // Lleno o bloqueado: queda en memoria y la partida sigue.
        }
    }
    memoria(a).set(k, texto);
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

/** `aparte`: otra partida del mismo juego que se guarda por separado (la de a dos no borra la que va contra el bot). */
export function guardarEstado<T>(a: Almacen | null, juego: SlugJuego, estado: T, aparte = ""): void {
    escribir(a, claveDe(juego, "partida") + aparte, estado);
}

export function leerEstado<T>(a: Almacen | null, juego: SlugJuego, valido: (x: unknown) => x is T, aparte = ""): T | null {
    const e = leer(a, claveDe(juego, "partida") + aparte);
    return e !== null && valido(e) ? e : null;
}

const esSegundos = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;

function mejores(a: Almacen | null, juego: SlugJuego): Record<string, unknown> {
    const m = leer(a, claveDe(juego, "tiempos"));
    if (typeof m !== "object" || m === null || (m as { v?: unknown }).v !== 1) return {};
    const t = (m as { mejores?: unknown }).mejores;
    return typeof t === "object" && t !== null ? (t as Record<string, unknown>) : {};
}

/** El mejor tiempo (en segundos enteros) de ese nivel, o null si aún no hay. */
export function mejorTiempo(a: Almacen | null, juego: SlugJuego, clave: string): number | null {
    const t = mejores(a, juego)[clave];
    return esSegundos(t) ? t : null;
}

/** Anota un tiempo terminado; queda como mejor si lo es. Relee antes de escribir, como sumarResultado. */
export function anotarTiempo(a: Almacen | null, juego: SlugJuego, clave: string, segundos: number): { mejor: number; nuevo: boolean } {
    const s = Math.max(0, Math.round(segundos));
    const antes = mejorTiempo(a, juego, clave);
    if (antes !== null && antes <= s) return { mejor: antes, nuevo: false };
    const todos = Object.fromEntries(Object.entries(mejores(a, juego)).filter(([, v]) => esSegundos(v)));
    escribir(a, claveDe(juego, "tiempos"), { v: 1, mejores: { ...todos, [clave]: s } });
    return { mejor: s, nuevo: true };
}

/** 65 → «1:05»; 3725 → «1:02:05». */
export function formatoTiempo(segundos: number): string {
    const s = Math.max(0, Math.floor(segundos));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
