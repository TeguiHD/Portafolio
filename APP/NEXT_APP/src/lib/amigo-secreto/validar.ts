/** Topes del amigo secreto (los mismos en el formulario y en el servidor). */
export const LIMITES = { minimo: 3, maximo: 40, grupo: 60, persona: 40, deseos: 500, monto: 10_000_000, diasFecha: 366, diasBorrado: 30, mensaje: 500, conversacion: 1000 } as const;

export interface GrupoNuevo {
    nombre: string;
    /** AAAA-MM-DD */
    fecha: string;
    monto: number | null;
    nombres: string[];
    /** Parejas que no se pueden tocar, por posición en `nombres`, cada una como [menor, mayor]. */
    exclusiones: [number, number][];
}

export type CampoGrupo = "nombre" | "fecha" | "monto" | "nombres" | "exclusiones";
export type ResultadoValidar = { ok: true; grupo: GrupoNuevo } | { ok: false; error: string; campo: CampoGrupo };

/** Caracteres que no se ven y cambian cómo se lee un texto: de control, de ancho cero y de dirección. */
function esInvisible(p: number): boolean {
    return (p >= 0x200b && p <= 0x200f) || (p >= 0x202a && p <= 0x202e) || (p >= 0x2066 && p <= 0x2069) || p === 0xfeff;
}

/**
 * Deja un texto escrito por un visitante listo para guardar: forma NFC, sin caracteres de control ni de dirección,
 * espacios juntos y recortado a `maximo`. Con `lineas` conserva los saltos (sin líneas vacías, 10 como mucho).
 * No quita HTML: el sitio lo muestra siempre como texto.
 */
export function limpiarTexto(texto: string, maximo: number, lineas = false): string {
    let limpio = "";
    for (const c of texto.normalize("NFC")) {
        const p = c.codePointAt(0)!;
        if (lineas && c === "\n") limpio += c;
        else if (p < 0x20 || p === 0x7f) limpio += " ";
        else if (!esInvisible(p)) limpio += c;
    }
    const junto = (s: string) => s.replace(/\s+/g, " ").trim();
    const listo = lineas ? limpio.split("\n").map(junto).filter(Boolean).slice(0, 10).join("\n") : junto(limpio);
    return Array.from(listo).slice(0, maximo).join("").trimEnd();
}

function fechaValida(texto: string): boolean {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
    if (!m) return false;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    return d.toISOString().slice(0, 10) === texto;
}

/** `dias` después de una fecha AAAA-MM-DD, en el mismo formato. */
export function sumarDias(fecha: string, dias: number): string {
    const [a, m, d] = fecha.split("-").map(Number) as [number, number, number];
    return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

const largo = (s: string) => Array.from(s).length;
const mal = (campo: CampoGrupo, error: string): ResultadoValidar => ({ ok: false, campo, error });

/** Revisa lo que llega del formulario (o de quien llame a la API a mano). `hoy` es la fecha de hoy en Chile, AAAA-MM-DD. */
export function validarGrupo(entrada: unknown, hoy: string): ResultadoValidar {
    if (typeof entrada !== "object" || entrada === null) return mal("nombre", "Faltan los datos del grupo.");
    const e = entrada as Record<string, unknown>;

    const nombre = typeof e.nombre === "string" ? limpiarTexto(e.nombre, 1000) : "";
    if (!nombre) return mal("nombre", "Ponle un nombre al grupo.");
    if (largo(nombre) > LIMITES.grupo) return mal("nombre", `El nombre del grupo no puede pasar de ${LIMITES.grupo} caracteres.`);

    if (typeof e.fecha !== "string" || !fechaValida(e.fecha)) return mal("fecha", "Elige la fecha del intercambio.");
    if (e.fecha < hoy) return mal("fecha", "La fecha del intercambio ya pasó.");
    if (e.fecha > sumarDias(hoy, LIMITES.diasFecha)) return mal("fecha", "La fecha del intercambio puede ser, como mucho, dentro de un año.");

    let monto: number | null = null;
    if (e.monto !== null && e.monto !== undefined && e.monto !== "") {
        if (typeof e.monto !== "number" || !Number.isInteger(e.monto) || e.monto < 0 || e.monto > LIMITES.monto) {
            return mal("monto", "El monto va en pesos, sin decimales, hasta $10.000.000.");
        }
        monto = e.monto;
    }

    if (!Array.isArray(e.nombres) || e.nombres.some((n) => typeof n !== "string")) return mal("nombres", "Escribe los nombres, uno por línea.");
    const nombres = (e.nombres as string[]).map((n) => limpiarTexto(n, 1000));
    if (nombres.length < LIMITES.minimo) return mal("nombres", `Hacen falta al menos ${LIMITES.minimo} personas.`);
    if (nombres.length > LIMITES.maximo) return mal("nombres", `El máximo es ${LIMITES.maximo} personas por grupo.`);
    if (nombres.some((n) => !n)) return mal("nombres", "Hay un nombre vacío en la lista.");
    const largoDeMas = nombres.find((n) => largo(n) > LIMITES.persona);
    if (largoDeMas) return mal("nombres", `«${largoDeMas.slice(0, 20)}…» es muy largo: cada nombre puede tener hasta ${LIMITES.persona} caracteres.`);
    for (let i = 0; i < nombres.length; i++) {
        for (let j = 0; j < i; j++) {
            if (nombres[i]!.localeCompare(nombres[j]!, "es", { sensitivity: "base" }) === 0) {
                return mal("nombres", `Hay dos «${nombres[j]}»: agrégale un apellido o un apodo a una.`);
            }
        }
    }

    if (!Array.isArray(e.exclusiones) || e.exclusiones.length > (LIMITES.maximo * (LIMITES.maximo - 1)) / 2) return mal("exclusiones", "Las parejas que no se pueden tocar no se entienden.");
    const vistas = new Set<string>();
    const exclusiones: [number, number][] = [];
    for (const par of e.exclusiones as unknown[]) {
        if (!Array.isArray(par) || par.length !== 2) return mal("exclusiones", "Las parejas que no se pueden tocar no se entienden.");
        const [a, b] = par as [unknown, unknown];
        const enRango = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < nombres.length;
        if (!enRango(a) || !enRango(b) || a === b) return mal("exclusiones", "Una pareja que no se puede tocar tiene que ser de dos personas distintas del grupo.");
        const orden: [number, number] = a < b ? [a, b] : [b, a];
        if (vistas.has(orden.join("-"))) continue;
        vistas.add(orden.join("-"));
        exclusiones.push(orden);
    }

    return { ok: true, grupo: { nombre, fecha: e.fecha, monto, nombres, exclusiones } };
}
