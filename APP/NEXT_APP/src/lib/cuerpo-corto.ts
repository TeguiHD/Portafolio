/** El JSON de un pedido, si es un objeto y cabe en `maximo` bytes. Deja de leer apenas se pasa, lo diga o no la cabecera. */
export async function cuerpoCorto(pedido: Request, maximo: number): Promise<Record<string, unknown> | null> {
    if (Number(pedido.headers.get("content-length") ?? 0) > maximo || !pedido.body) return null;
    const lector = pedido.body.getReader(), partes: Uint8Array[] = [];
    let van = 0;
    for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        van += value.byteLength;
        if (van > maximo) { await lector.cancel().catch(() => undefined); return null; }
        partes.push(value);
    }
    try {
        const v: unknown = JSON.parse(new TextDecoder().decode(Buffer.concat(partes)));
        return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch { return null; }
}
