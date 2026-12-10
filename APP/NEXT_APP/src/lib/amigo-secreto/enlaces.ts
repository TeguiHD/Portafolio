/** Los enlaces del amigo secreto. Sin dependencias del servidor: lo usan las páginas y la API. */

/** El secreto va en el fragmento: el navegador no lo manda al servidor ni lo pone en el `Referer`. */
export function enlace(origen: string, tipo: "o" | "p", secreto: string): string {
    return enlaceDeFragmento(origen, `${tipo}.${secreto}`);
}

/** El enlace completo desde el fragmento que entrega la API («p.<secreto>» u «o.<secreto>»). */
export function enlaceDeFragmento(origen: string, fragmento: string): string {
    return `${origen.replace(/\/+$/, "")}/amigo-secreto/entrar#${fragmento}`;
}

export function leerFragmento(texto: string): { tipo: "o" | "p"; secreto: string } | null {
    const m = /^#?([op])\.([A-Za-z0-9_-]{43})$/.exec(texto);
    return m ? { tipo: m[1] as "o" | "p", secreto: m[2]! } : null;
}

/** El mensaje que se manda por WhatsApp con el enlace de una persona. */
export function mensajeDeInvitacion(persona: string, grupo: string, url: string): string {
    return `Hola ${persona}, este es tu enlace del amigo secreto «${grupo}». Ábrelo para ver a quién le regalas: ${url}`;
}

/** Abre WhatsApp con el texto listo; quien lo manda elige a quién. */
export function enlaceWhatsApp(texto: string): string {
    return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}
