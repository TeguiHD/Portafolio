/**
 * Cifra un texto con una contraseña: AES-256 en modo GCM (también detecta si alguien lo tocó), con la clave sacada de la
 * contraseña por PBKDF2-SHA-256 con 600.000 vueltas, lo que pide OWASP. La sal y el vector van junto al texto cifrado.
 */
const MARCA = "dncl1:", VUELTAS = 600_000;

async function claveDe(contrasena: string, sal: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(contrasena.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: VUELTAS }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export const estaCifrado = (texto: string) => texto.startsWith(MARCA);
/** Bytes que ocupa cifrado un texto de `n` bytes: sal, vector y sello, en base64 y con la marca. */
export const bytesCifrado = (n: number) => MARCA.length + 4 * Math.ceil((16 + 12 + n + 16) / 3);

export async function cifrar(texto: string, contrasena: string): Promise<string> {
    const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await claveDe(contrasena, sal), new TextEncoder().encode(texto)));
    let binario = "";
    for (const parte of [sal, iv, cifrado]) for (const b of parte) binario += String.fromCharCode(b);
    return MARCA + btoa(binario);
}

/** El texto, o null si la contraseña no es o el contenido está dañado (GCM no distingue una cosa de la otra). */
export async function descifrar(texto: string, contrasena: string): Promise<string | null> {
    try {
        const datos = Uint8Array.from(atob(texto.slice(MARCA.length)), (c) => c.charCodeAt(0));
        const claro = await crypto.subtle.decrypt({ name: "AES-GCM", iv: datos.slice(16, 28) }, await claveDe(contrasena, datos.slice(0, 16)), datos.slice(28));
        return new TextDecoder("utf-8", { fatal: true }).decode(claro);
    } catch { return null; }
}
