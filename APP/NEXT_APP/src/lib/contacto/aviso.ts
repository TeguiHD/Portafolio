import { SITE_URL } from "@/lib/seo/metadata";
import { textoOrigen } from "@/lib/contacto-origen";

/**
 * El aviso por correo de cada mensaje del formulario. Lo envía un Worker de Cloudflare (infra/aviso-contacto) a la casilla
 * verificada del dueño, con «Responder» apuntando a quien escribió. El mensaje ya quedó guardado en la base: si el aviso
 * falla, no se pierde nada y sigue en /admin/contact.
 */
export interface DatosAviso { nombre: string | null; correo: string; mensaje: string; origen: string | null }
export interface Aviso { asunto: string; texto: string; responderA: string }

const MAX_NOMBRE_ASUNTO = 60;

export function armarAviso(d: DatosAviso): Aviso {
    const plano = (s: string) => s.replace(/\s+/g, " ").trim();
    let quien = plano(d.nombre ?? "") || plano(d.correo);
    if (quien.length > MAX_NOMBRE_ASUNTO) quien = `${quien.slice(0, MAX_NOMBRE_ASUNTO - 1)}…`;
    const origen = textoOrigen(d.origen);
    const texto = [
        `Nombre: ${d.nombre?.trim() || "(no lo dio)"}`,
        `Correo: ${d.correo}`,
        ...(origen ? [`Cómo llegó: ${origen}`] : []),
        "",
        d.mensaje,
        "",
        "—",
        "Responde este correo para contestarle directamente.",
        `También está en tu panel: ${SITE_URL}/admin/contact`,
    ].join("\n");
    return { asunto: `${quien} te escribió desde nicoholas.dev`, texto, responderA: d.correo };
}

interface OpcionesAviso { url: string | undefined; token: string | undefined; fetcher?: typeof fetch; tiempo?: number }

/** Envía el aviso al Worker. Nunca lanza: devuelve si salió. Sin dirección o clave configuradas, no hace nada. */
export async function avisarContacto(d: DatosAviso, { url, token, fetcher = fetch, tiempo = 8000 }: OpcionesAviso): Promise<boolean> {
    if (!url || !token) return false;
    const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), tiempo);
    try {
        const r = await fetcher(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify(armarAviso(d)),
            signal: corte.signal,
        });
        return r.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(reloj);
    }
}
