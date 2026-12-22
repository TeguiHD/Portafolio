/** El primer objeto JSON de la respuesta, sin cercas de código ni razonamiento; null si no hay uno válido. */
export function leerJson(texto: string): Record<string, unknown> | null {
    const limpio = texto.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "").trim();
    const desde = limpio.indexOf("{"), hasta = limpio.lastIndexOf("}");
    if (desde < 0 || hasta <= desde) return null;
    try {
        const d: unknown = JSON.parse(limpio.slice(desde, hasta + 1));
        return d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}
