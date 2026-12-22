/** Lo de las llaves de acceso (passkeys) que no necesita servidor: nombres y qué error se le dice a quien la usa. */

/**
 * Quién guarda la llave, según el identificador público del modelo (AAGUID). Solo sirve para mostrar un nombre: no está
 * firmado y no decide nada. Lista: github.com/passkeydeveloper/passkey-authenticator-aaguids.
 */
const GESTORES: Record<string, string> = {
    "ea9b8d66-4d01-1d21-3ce4-b6b48cb575d4": "Administrador de contraseñas de Google",
    "adce0002-35bc-c60a-648b-0b25f1f05503": "Chrome en Mac",
    "fbfc3007-154e-4ecc-8c0b-6e020557d7bd": "Contraseñas de Apple",
    "08987058-cadc-4b81-b6e1-30de50dcbe96": "Windows Hello",
    "9ddd1817-af5a-4672-a2b9-3e3dd95000a9": "Windows Hello",
    "6028b017-b1d4-4c02-b4b3-afcdafc96bb2": "Windows Hello",
    "bada5566-a7aa-401f-bd96-45619a55120d": "1Password",
    "d548826e-79b4-db40-a3d8-11116f7e8349": "Bitwarden",
    "50726f74-6f6e-5061-7373-50726f746f6e": "Proton Pass",
    "531126d6-e717-415c-9320-3d9aa6981239": "Dashlane",
    "fdb141b2-5d84-443e-8a35-4698c205a502": "KeePassXC",
    "53414d53-554e-4700-0000-000000000000": "Samsung Pass",
};
export const gestorDe = (aaguid: string): string | null => GESTORES[aaguid.toLowerCase()] ?? null;

/** El nombre que se guarda: sin espacios de más, sin caracteres de control y de 60 letras como mucho. */
export const nombreLlave = (texto: string): string => texto.replace(/\p{C}+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);

export interface LlaveGuardada { id: string; nombre: string; gestor: string | null; sincronizada: boolean; creada: string; usada: string | null }

/** `quien`: el identificador de la cuenta que conoce el gestor de llaves (null si nunca ha creado una). */
export interface EstadoLlaves { llaves: LlaveGuardada[]; quien: string | null }

/** Lo que se dice cuando el navegador no entrega la llave. `null`: la persona cerró la ventana y no hay nada que explicar. */
export function motivoLlave(error: unknown): string | null {
    const nombre = error instanceof Error ? error.name : "";
    if (nombre === "NotAllowedError" || nombre === "AbortError") return null;
    if (nombre === "InvalidStateError") return "Este equipo ya tiene una llave de tu cuenta.";
    if (nombre === "SecurityError") return "Las llaves de acceso solo funcionan en la dirección oficial del sitio.";
    if (nombre === "NotSupportedError" || nombre === "ConstraintError") return "Este equipo no puede guardar llaves de acceso: necesita huella, cara o PIN.";
    return "No se pudo usar la llave en este equipo.";
}
