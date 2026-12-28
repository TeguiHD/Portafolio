/**
 * De qué se puede hablar. Cada motivo trae lo que conviene contar desde el primer mensaje: es lo que igual preguntaría después,
 * y ahorra un día de correos. Lo usan el menú «Hablemos» de la barra y el formulario de contacto.
 */
export const MOTIVOS = [
    { id: "nuevo", nombre: "Un sistema o un sitio nuevo", que: "Partir de cero o reemplazar una planilla", cuenta: "Qué hacen hoy a mano, cuántas personas lo usarían y con qué programas tendría que conversar." },
    { id: "arreglar", nombre: "Algo que ya existe y falla", que: "Está lento, se cae o nadie lo entiende", cuenta: "Qué debería hacer, qué hace, y desde cuándo. Si tiene dirección, pégala." },
    { id: "seguridad", nombre: "Revisar la seguridad", que: "De un sitio o un sistema tuyo", cuenta: "La dirección y tu relación con el sitio. Solo reviso con permiso de quien es dueño." },
    { id: "trabajo", nombre: "Trabajo o colaboración", que: "Un cargo, una clase o una idea en conjunto", cuenta: "De qué se trata y dónde puedo leer más." },
] as const;
export type Motivo = (typeof MOTIVOS)[number];

const AVISO = "contacto:motivo", PREFIJO = "#hablemos-";
const motivo = (id: string) => MOTIVOS.find((m) => m.id === id) ?? null;
/** Le pide al formulario de esta misma página que se abra. Dice si había uno. */
export const pedirContacto = (id: string) => !dispatchEvent(new CustomEvent(AVISO, { detail: id, cancelable: true }));

/**
 * El motivo también se guarda un momento en la pestaña. Si el sitio cambió de versión con la página abierta, Next pide la página de
 * destino entera y bota lo que va después de «#»: sin esto se llegaba a Contacto con el formulario cerrado. `mensaje` es lo que ya se
 * sabe (el sitio revisado y lo que no cumple), para que nadie lo tenga que copiar.
 */
const VIGENCIA = 30_000;
export function recordarMotivo(id: string, mensaje = ""): void { try { sessionStorage.setItem(AVISO, JSON.stringify([Date.now(), id, mensaje])); } catch { /* sin almacenamiento queda la dirección */ } }
interface Guardado { motivo: Motivo; mensaje: string }
function motivoGuardado(): Guardado | null {
    try {
        const [cuando, id, mensaje] = JSON.parse(sessionStorage.getItem(AVISO) ?? "[]") as [number?, string?, string?]; sessionStorage.removeItem(AVISO);
        const m = id && Math.abs(Date.now() - Number(cuando)) < VIGENCIA ? motivo(id) : null;
        return m && { motivo: m, mensaje: typeof mensaje === "string" ? mensaje : "" };
    } catch { return null; }
}
/** El formulario escucha los pedidos y el motivo con que se llegó en la dirección (/contacto#hablemos-nuevo). */
export function alPedirContacto(abrir: (m: Motivo, mensaje?: string) => void): () => void {
    const oir = (e: Event) => { const m = motivo((e as CustomEvent<string>).detail); if (m) { e.preventDefault(); abrir(m); } };
    const mirar = () => { const guardado = motivoGuardado(), m = location.hash.startsWith(PREFIJO) ? motivo(location.hash.slice(PREFIJO.length)) : guardado?.motivo; if (m) { history.replaceState(history.state, "", location.pathname + location.search); abrir(m, guardado?.motivo === m ? guardado.mensaje : ""); } };
    addEventListener(AVISO, oir); addEventListener("hashchange", mirar); mirar();
    return () => { removeEventListener(AVISO, oir); removeEventListener("hashchange", mirar); };
}
