/**
 * Con qué se abrió una sesión, y qué se le permite por eso. Los dos pasos son opcionales: quien entra solo con la clave usa el
 * panel igual, pero su sesión dura menos, sus acciones delicadas piden confirmar siempre y su clave tiene que ser más larga
 * (NIST SP 800-63B-4: 15 caracteres si es lo único que se pide, revisada contra las filtradas y sin exigir símbolos).
 */
export type Ingreso = "clave" | "dos_pasos" | "llave";
const HORA = 3_600_000;

export const confirmaAlEntrar = (ingreso: string): boolean => ingreso === "dos_pasos" || ingreso === "llave";
export const duracionSesionMs = (ingreso: string): number => (confirmaAlEntrar(ingreso) ? 7 * 24 : 24) * HORA;
export const largoMinimo = (dosPasos: boolean): number => (dosPasos ? 12 : 15);
export const LARGO_MAXIMO = 200;

/** Lo que tiene de malo una clave nueva, dicho para quien la escribe, o null. Si está filtrada se mira aparte: hay que preguntar afuera. */
export function problemaClave(nueva: string, { actual, correo, dosPasos }: { actual: string; correo: string; dosPasos: boolean }): string | null {
    const minimo = largoMinimo(dosPasos);
    if (nueva.length < minimo) return `La clave nueva debe tener al menos ${minimo} caracteres. Una frase de cuatro o cinco palabras sirve.`;
    if (nueva.length > LARGO_MAXIMO) return "La clave nueva es demasiado larga.";
    if (nueva === actual) return "La clave nueva no puede ser la misma que la actual.";
    if (new Set(nueva.toLowerCase()).size < 5) return "La clave nueva repite muy pocas letras.";
    const usuario = correo.split("@")[0]?.toLowerCase() ?? "";
    if (usuario.length > 3 && nueva.toLowerCase().includes(usuario)) return "La clave nueva no puede llevar tu correo.";
    return null;
}
