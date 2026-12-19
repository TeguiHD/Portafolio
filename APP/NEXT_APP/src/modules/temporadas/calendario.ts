/**
 * Las temporadas del sitio y cuándo empieza y termina cada una, siempre con la fecha de Chile: un visitante con el
 * reloj en otra zona ve lo mismo que uno en Santiago.
 *
 * `temporadaEn` y `aplicarTemporada` son autocontenidas a propósito: el script en línea del `<head>` las lleva como
 * texto (`toString()`) para marcar la temporada antes del primer pintado. No pueden usar nada de fuera de su cuerpo.
 * Diseño: docs/superpowers/specs/2026-12-18-temporadas-juegos-ia-design.md.
 */

export type Temporada = "navidad" | "anio-nuevo" | "san-valentin" | "pascua" | "fiestas-patrias" | "halloween";

export const TEMPORADAS: Record<Temporada, { nombre: string }> = {
    navidad: { nombre: "Navidad" },
    "anio-nuevo": { nombre: "Año Nuevo" },
    "san-valentin": { nombre: "San Valentín" },
    pascua: { nombre: "Pascua" },
    "fiestas-patrias": { nombre: "Fiestas Patrias" },
    halloween: { nombre: "Halloween" },
};

/** Domingo de Pascua de un año, como [mes (1–12), día]. Algoritmo anónimo gregoriano (Meeus/Jones/Butcher). */
export function pascua(anio: number): [number, number] {
    const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    return [Math.floor(n / 31), (n % 31) + 1];
}

/** La temporada vigente en ese instante (fecha de Chile), o null. Autocontenida: ver arriba. */
export function temporadaEn(ms: number, calcPascua: (anio: number) => [number, number]): Temporada | null {
    const partes = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(ms));
    let a = 0, m = 0, d = 0;
    for (const p of partes) {
        if (p.type === "year") a = Number(p.value);
        else if (p.type === "month") m = Number(p.value);
        else if (p.type === "day") d = Number(p.value);
    }
    const k = m * 100 + d;
    if (k >= 1201 && k <= 1226) return "navidad";
    if (k >= 1227 || k <= 102) return "anio-nuevo";
    if (k >= 210 && k <= 215) return "san-valentin";
    if (k >= 910 && k <= 921) return "fiestas-patrias";
    if (k >= 1024 && k <= 1101) return "halloween";
    // Pascua: de Jueves Santo (tres días antes del domingo) al Lunes de Pascua.
    const p = calcPascua(a), dias = (Date.UTC(a, m - 1, d) - Date.UTC(a, p[0] - 1, p[1])) / 864e5;
    if (dias >= -3 && dias <= 1) return "pascua";
    return null;
}

/** La temporada vigente ahora (o en `ms`), con la fecha de Chile. */
export function temporada(ms = Date.now()): Temporada | null {
    return temporadaEn(ms, pascua);
}

/** El año en Chile en ese instante: con él se recuerda que alguien apagó los adornos de esta temporada (y no de la próxima). */
export function anioDe(ms = Date.now()): number {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric" }).format(new Date(ms)));
}

/**
 * Con qué se recuerda que alguien apagó los adornos (`localStorage["adornos-apagados"]`): la temporada y su año en Chile.
 * Año Nuevo cruza el cambio de año, así que va con el año que empieza: del 27-12-2026 al 2-1-2027 es «anio-nuevo-2027».
 * Autocontenida: también la usa el script en línea.
 */
export function claveApagado(t: string, ms: number): string {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric" }).formatToParts(new Date(ms));
    const v = (k: string) => Number((p.find((x) => x.type === k) || { value: "0" }).value);
    return t + "-" + (t === "anio-nuevo" && v("month") === 12 ? v("year") + 1 : v("year"));
}

/**
 * Lo que falta para el Año Nuevo, solo el 31 de diciembre de Chile; `anio` es el que empieza. Fuera de ese día, null.
 */
export function cuentaRegresiva(ms: number): { h: number; m: number; s: number; anio: number } | null {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(ms));
    const v = (t: Intl.DateTimeFormatPartTypes) => Number(p.find((x) => x.type === t)?.value ?? 0);
    if (v("month") !== 12 || v("day") !== 31) return null;
    const faltan = 86_400 - (v("hour") * 3600 + v("minute") * 60 + v("second"));
    return { h: Math.floor(faltan / 3600), m: Math.floor((faltan % 3600) / 60), s: faltan % 60, anio: v("year") + 1 };
}

/** Fecha y hora de Chile en ese instante. */
function enChile(ms: number) {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(ms));
    const v = (t: Intl.DateTimeFormatPartTypes) => Number(p.find((x) => x.type === t)?.value ?? 0);
    return { a: v("year"), m: v("month"), d: v("day"), h: v("hour"), min: v("minute"), s: v("second") };
}

/** El mes (1–12) y el día de Chile en ese instante. */
export function mesDia(ms = Date.now()): [number, number] {
    const c = enChile(ms);
    return [c.m, c.d];
}

/** La hora de Chile en ese instante, con decimales (las 23:15 son 23,25). */
export function horaChile(ms = Date.now()): number {
    const c = enChile(ms);
    return c.h + c.min / 60 + c.s / 3600;
}

/** El día del calendario de adviento (1 al 26 de diciembre de Chile), o null. */
export function diaDeAdviento(ms = Date.now()): number | null {
    const c = enChile(ms);
    return c.m === 12 && c.d <= 26 ? c.d : null;
}

/**
 * La frase del pie que cuenta los días hasta el día grande de la temporada («Faltan 7 días para Navidad.»), el saludo de
 * ese día, o null cuando ya pasó (los adornos siguen unos días más).
 */
export function cuentaDelPie(t: Temporada, ms = Date.now()): string | null {
    const c = enChile(ms);
    const hasta = (m: number, d: number, a = c.a) => Math.round((Date.UTC(a, m - 1, d) - Date.UTC(c.a, c.m - 1, c.d)) / 864e5);
    const faltan = (n: number, que: string) => (n === 1 ? `Falta 1 día para ${que}.` : `Faltan ${n} días para ${que}.`);
    switch (t) {
        case "navidad": {
            const n = hasta(12, 25);
            return n > 1 ? faltan(n, "Navidad") : n === 1 ? "Hoy es Nochebuena." : n === 0 ? "Feliz Navidad." : null;
        }
        case "anio-nuevo": {
            if (c.m === 1) return `Feliz ${c.a}.`;
            const n = hasta(1, 1, c.a + 1);
            return n > 1 ? faltan(n, String(c.a + 1)) : `Hoy se despide ${c.a}.`;
        }
        case "san-valentin": {
            const n = hasta(2, 14);
            return n > 0 ? faltan(n, "San Valentín") : n === 0 ? "Hoy es San Valentín." : null;
        }
        case "pascua": {
            const [m, d] = pascua(c.a), n = hasta(m, d);
            return n > 0 ? faltan(n, "el Domingo de Pascua") : n === 0 ? "Hoy es Domingo de Pascua." : null;
        }
        case "fiestas-patrias": {
            const n = hasta(9, 18);
            return n > 0 ? faltan(n, "el 18") : n === 0 ? "¡Viva Chile!" : n === -1 ? "Hoy es el día de las Glorias del Ejército." : null;
        }
        case "halloween": {
            const n = hasta(10, 31);
            return n > 0 ? faltan(n, "Halloween") : n === 0 ? "Hoy es Halloween." : null;
        }
    }
}

/** Las páginas con un huevito de Pascua (pascua/huevitos.ts las usa en el mismo orden; una prueba lo comprueba). */
export const RUTAS_HUEVITOS: readonly string[] = ["/", "/juegos", "/herramientas", "/blog", "/sobre-mi"];

/**
 * Marca `<html data-temporada>` antes de pintar. Autocontenida: ver arriba.
 * - `?temporada=<clave>` o `?temporada=ninguna` es una vista previa que dura lo que la pestaña (sessionStorage).
 * - `localStorage["adornos-apagados"] = claveApagado(...)`: el visitante apagó los adornos de esta temporada (también
 *   en vista previa). La temporada vigente queda en `data-temporada-vigente` aunque esté apagada.
 * - Dentro de una ventana del modo escritorio no hay adornos.
 * Cada acceso al almacenamiento va en try: en algunos modos privados lanzan.
 */
export function aplicarTemporada(en: typeof temporadaEn, calc: typeof pascua, clave: typeof claveApagado, rutas: readonly string[]): void {
    const raiz = document.documentElement;
    if (raiz.hasAttribute("data-ventana")) return;
    const validas = ["navidad", "anio-nuevo", "san-valentin", "pascua", "fiestas-patrias", "halloween"];
    const ahora = Date.now();
    let t: string | null = en(ahora, calc), vista: string | null = null;
    const pedida = new URLSearchParams(location.search).get("temporada");
    if (pedida && (pedida === "ninguna" || validas.indexOf(pedida) >= 0)) vista = pedida;
    try {
        if (vista) sessionStorage.setItem("temporada", vista);
        else vista = sessionStorage.getItem("temporada");
    } catch { /* sin almacenamiento: la vista previa vale para esta página */ }
    if (vista === "ninguna") t = null;
    else if (vista && validas.indexOf(vista) >= 0) t = vista;
    // La vigente queda anotada aunque esté apagada: el pie la usa para ofrecer «Encender».
    if (t) {
        raiz.dataset.temporadaVigente = t;
        const anio = new Intl.DateTimeFormat("en-US", { timeZone: "America/Santiago", year: "numeric" }).format(new Date(ahora));
        try {
            if (localStorage.getItem("adornos-apagados") === clave(t, ahora)) t = null;
            // Pascua: si ya se encontraron los cinco huevitos este año, el punto dorado va desde el primer pintado. Cuenta
            // cada página una vez y solo las que tienen huevito (lo guardado puede venir alterado).
            if (t === "pascua") {
                const lista: unknown = JSON.parse(localStorage.getItem("pascua-" + anio) || "[]");
                const vistas: string[] = [];
                if (Array.isArray(lista)) for (const r of lista) if (rutas.indexOf(r) >= 0 && vistas.indexOf(r) < 0) vistas.push(r);
                if (vistas.length >= rutas.length) raiz.dataset.pascuaCompleta = "";
            }
        } catch { /* idem */ }
    } else delete raiz.dataset.temporadaVigente;
    if (t) raiz.dataset.temporada = t; else delete raiz.dataset.temporada;
}

/** El código del script en línea: las funciones autocontenidas, llamadas con sus dependencias como argumentos. */
export const CODIGO_TEMPORADA = `try{(${aplicarTemporada.toString()})(${temporadaEn.toString()},${pascua.toString()},${claveApagado.toString()},${JSON.stringify(RUTAS_HUEVITOS)})}catch(e){}`;
