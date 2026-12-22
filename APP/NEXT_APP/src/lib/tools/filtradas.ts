/**
 * ¿Una contraseña ya apareció en una filtración? Se pregunta a Pwned Passwords (Have I Been Pwned) sin mandarla: se
 * calcula su huella SHA-1 aquí, viajan solo los 5 primeros caracteres y el servicio responde con todas las huellas que
 * empiezan igual (cientos). La comparación final se hace en el navegador.
 * https://haveibeenpwned.com/API/v3#SearchingPwnedPasswordsByRange
 */
const SERVICIO = "https://api.pwnedpasswords.com/range/";

export async function huellaSha1(texto: string): Promise<string> {
    const bytes = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function vecesFiltrada(lista: string, resto: string): number {
    const fila = lista.split(/\r?\n/).find((l) => l.startsWith(`${resto}:`));
    return fila ? Number(fila.slice(resto.length + 1)) || 0 : 0;
}

export async function consultarFiltracion(clave: string, signal?: AbortSignal, pedir: typeof fetch = fetch): Promise<number> {
    const h = await huellaSha1(clave);
    const r = await pedir(SERVICIO + h.slice(0, 5), { credentials: "omit", referrerPolicy: "no-referrer", signal });
    if (!r.ok) throw new Error(`El servicio respondió ${r.status}`);
    return vecesFiltrada(await r.text(), h.slice(5));
}
