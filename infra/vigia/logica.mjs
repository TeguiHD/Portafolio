/**
 * Qué hacer con cada revisión, sin red ni reloj propio: se prueba sola (logica.test.mjs).
 *
 * Avisa a la tercera falla seguida, no a la primera: publicar una versión nueva corta el sitio unos segundos, y un aviso que
 * suena por nada es un aviso que se deja de leer. Después calla hasta que el sitio vuelve.
 */
export const SEGUIDAS = 3, GUARDADAS = 50;
export const NUEVO = { fallas: 0, desde: null, avisado: false, motivo: null, cortes: [], ultima: null };

export const duracion = (ms) => {
    const min = Math.max(1, Math.round(ms / 60_000)), h = Math.floor(min / 60), m = min % 60;
    return h ? `${h} h${m ? ` ${m} min` : ""}` : `${min} min`;
};
const hora = (ms) => new Date(ms).toLocaleString("es-CL", { timeZone: "America/Santiago", weekday: "long", hour: "2-digit", minute: "2-digit", hour12: false });

/** @returns {{ estado: object, correo: { asunto: string, texto: string } | null }} */
export function paso(estado, revision, ahora) {
    const ultima = { cuando: ahora, bien: revision.bien, ms: revision.ms };
    if (revision.bien) {
        if (!estado.avisado) return { estado: { ...NUEVO, cortes: estado.cortes, ultima }, correo: null };
        const cortes = [...estado.cortes, { desde: estado.desde, hasta: ahora, motivo: estado.motivo }].slice(-GUARDADAS), duro = duracion(ahora - estado.desde);
        return {
            estado: { ...NUEVO, cortes, ultima },
            correo: { asunto: `devnico.cl volvió: estuvo ${duro} sin responder`, texto: `Dejó de responder el ${hora(estado.desde)} y volvió el ${hora(ahora)}.\nLo que se vio: ${estado.motivo}.\n\nSi merece explicación, va en https://devnico.cl/fallas` },
        };
    }
    const fallas = estado.fallas + 1, desde = estado.desde ?? ahora, avisar = fallas >= SEGUIDAS && !estado.avisado;
    return {
        estado: { ...estado, fallas, desde, motivo: revision.motivo, avisado: estado.avisado || avisar, ultima },
        correo: avisar ? { asunto: "devnico.cl no responde", texto: `No responde desde el ${hora(desde)}.\nLo que se ve: ${revision.motivo}.\n\nLas páginas públicas se siguen mostrando desde la copia de Cloudflare. No funcionan los formularios, el panel ni las salas de juego.\nCuando vuelva llega otro correo.` } : null,
    };
}

/** Lo que contestó /api/health, en palabras. */
export function leer(status, cuerpo) {
    if (status === 200 && cuerpo?.ok) return { bien: true };
    if (cuerpo && cuerpo.base === false) return { bien: false, motivo: "el sitio contesta, pero la base de datos no" };
    if (status === 530 || status === 502 || status === 504) return { bien: false, motivo: `Cloudflare no alcanza el sitio (error ${status})` };
    return { bien: false, motivo: `respondió ${status}` };
}
