/** Baja un archivo .gz de public/ y lo abre en el navegador. Va comprimido de antes porque un binario no lo comprime la red. */
export async function abrirGz(url: string): Promise<Uint8Array> {
    const r = await fetch(url);
    if (!r.ok || !r.body) throw new Error(`${url} respondió ${r.status}`);
    return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
