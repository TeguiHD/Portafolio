/**
 * De qué se puede hablar. Cada motivo trae lo que conviene contar desde el primer mensaje: es lo que igual preguntaría después,
 * y ahorra un día de correos. Se eligen en el formulario de contacto, o llegan elegidos desde otra página.
 */
export const MOTIVOS = [
    { id: "nuevo", nombre: "Un sistema o un sitio nuevo", que: "Partir de cero o reemplazar una planilla", cuenta: "Qué hacen hoy a mano, cuántas personas lo usarían y con qué programas tendría que conversar." },
    { id: "arreglar", nombre: "Algo que ya existe y falla", que: "Está lento, se cae o nadie lo entiende", cuenta: "Qué debería hacer, qué hace, y desde cuándo. Si tiene dirección, pégala." },
    { id: "seguridad", nombre: "Revisar la seguridad", que: "De un sitio o un sistema tuyo", cuenta: "La dirección y tu relación con el sitio. Solo reviso con permiso de quien es dueño." },
    { id: "trabajo", nombre: "Trabajo o colaboración", que: "Un cargo, una clase o una idea en conjunto", cuenta: "De qué se trata y dónde puedo leer más." },
] as const;
export type Motivo = (typeof MOTIVOS)[number];

const GUARDADO = "contacto:motivo", PREFIJO = "#hablemos-";
export const motivo = (id: string) => MOTIVOS.find((m) => m.id === id) ?? null;

/**
 * El motivo también se guarda un momento en la pestaña. Si el sitio cambió de versión con la página abierta, Next pide la página de
 * destino entera y bota lo que va después de «#»: sin esto se llegaba a Contacto con el formulario cerrado. `mensaje` es lo que ya se
 * sabe (el sitio revisado y lo que no cumple), para que nadie lo tenga que copiar.
 */
const VIGENCIA = 30_000;
export function recordarMotivo(id: string, mensaje = ""): void { try { sessionStorage.setItem(GUARDADO, JSON.stringify([Date.now(), id, mensaje])); } catch { /* sin almacenamiento queda la dirección */ } }
interface Guardado { motivo: Motivo; mensaje: string }
function motivoGuardado(): Guardado | null {
    try {
        const [cuando, id, mensaje] = JSON.parse(sessionStorage.getItem(GUARDADO) ?? "[]") as [number?, string?, string?]; sessionStorage.removeItem(GUARDADO);
        const m = id && Math.abs(Date.now() - Number(cuando)) < VIGENCIA ? motivo(id) : null;
        return m && { motivo: m, mensaje: typeof mensaje === "string" ? mensaje : "" };
    } catch { return null; }
}
/** El formulario se abre con el motivo con que se llegó: en la dirección (/contacto#hablemos-nuevo) o guardado. */
export function alPedirContacto(abrir: (m: Motivo, mensaje?: string) => void): () => void {
    const mirar = () => { const guardado = motivoGuardado(), m = location.hash.startsWith(PREFIJO) ? motivo(location.hash.slice(PREFIJO.length)) : guardado?.motivo; if (m) { history.replaceState(history.state, "", location.pathname + location.search); abrir(m, guardado?.motivo === m ? guardado.mensaje : ""); } };
    addEventListener("hashchange", mirar); mirar();
    return () => removeEventListener("hashchange", mirar);
}
