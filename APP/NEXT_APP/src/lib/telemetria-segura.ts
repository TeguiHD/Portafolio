/**
 * Qué se anota de una dirección en los registros de seguridad. La consulta y el sitio de origen pueden traer correos,
 * códigos o búsquedas de la persona: para investigar un ataque basta con los nombres de los parámetros y el origen.
 */
const MAXIMO = 200;

export function nombresDeConsulta(consulta: string): string | undefined {
    const nombres = [...new Set(new URLSearchParams(consulta).keys())].join(",");
    return nombres.slice(0, MAXIMO) || undefined;
}

export function soloOrigen(referer: string | null): string | undefined {
    if (!referer) return undefined;
    try {
        const { origin } = new URL(referer);
        return origin === "null" ? undefined : origin;
    } catch {
        return undefined;
    }
}
