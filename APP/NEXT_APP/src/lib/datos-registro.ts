/**
 * Lo que manda el navegador para los registros de uso (visitas y herramientas) lo puede escribir cualquiera: antes de
 * guardarlo queda en pocos datos sueltos y cortos. Sin esto, un pedido podía llenar la base de a un megabyte por vez.
 */
export function metadatosSeguros(entrada: unknown, claves = 10, largo = 200): Record<string, string | number | boolean> {
    if (!entrada || typeof entrada !== "object" || Array.isArray(entrada)) return {};
    const salida: [string, string | number | boolean][] = [];
    for (const [k, v] of Object.entries(entrada).slice(0, claves)) {
        const clave = k.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 50);
        if (!clave) continue;
        if (typeof v === "string") salida.push([clave, v.slice(0, largo)]);
        else if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) salida.push([clave, v]);
    }
    return Object.fromEntries(salida);
}

/** El país lo pone Cloudflare en cada pedido, en dos letras. «XX» y «T1» (red Tor) no son países. */
export function paisCliente(h: Headers): string | null {
    const p = h.get("cf-ipcountry")?.trim().toUpperCase() ?? "";
    return /^[A-Z]{2}$/.test(p) && p !== "XX" ? p : null;
}
