/** Abre en el navegador una respuesta cuyo contenido es un .gz. No es lo mismo que Content-Encoding: aquí el .gz es el archivo. */
export async function abreGz(r: Response): Promise<Uint8Array<ArrayBuffer>> {
    if (!r.body) throw new Error("respuesta vacía");
    return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
/** Baja un archivo .gz de public/ y lo abre. Va comprimido de antes porque un binario no lo comprime la red. */
export async function abrirGz(url: string): Promise<Uint8Array> {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} respondió ${r.status}`);
    return abreGz(r);
}
