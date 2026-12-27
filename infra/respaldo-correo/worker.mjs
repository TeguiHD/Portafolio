import { EmailMessage } from "cloudflare:email";

/**
 * Saca del servidor la copia diaria de devnico.cl: recibe un correo ya armado (con el paquete cifrado adjunto) y lo manda
 * por Email Routing a la casilla verificada del dueño. El enlace `send_email` solo deja escribir a esa casilla, así que
 * aunque la clave se filtrara nadie podría mandarle correo a otra persona.
 *
 * El paquete llega cifrado con una clave que no pasa por aquí. Variables (las pone publicar.sh): TOKEN, DE, PARA, CORREO.
 */
/** Cloudflare admite 25 MiB por correo; las partes son de 7 MB y en base64 crecen un tercio. */
const MAXIMO = 20 * 1024 * 1024;

async function mismaClave(dada, esperada) {
    const [a, b] = await Promise.all([dada, esperada].map((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
    return crypto.subtle.timingSafeEqual(a, b);
}

export default {
    async fetch(request, env) {
        if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
        if (!env.TOKEN || !(await mismaClave(request.headers.get("authorization") ?? "", `Bearer ${env.TOKEN}`))) return new Response(null, { status: 401 });
        const largo = Number(request.headers.get("content-length"));
        if (!request.body || !(largo > 0)) return new Response(null, { status: 411 });
        if (largo > MAXIMO) return new Response(null, { status: 413 });
        try {
            // Como texto y no como flujo: con el flujo de la petición, send() cae con un 502 sin explicación (26-12-2026).
            await env.CORREO.send(new EmailMessage(env.DE, env.PARA, await request.text()));
        } catch (e) {
            const motivo = e instanceof Error ? e.message : String(e);
            console.error("envío fallido", motivo);
            // 500 y no 502: a los 502 Cloudflare les cambia el texto y el motivo se pierde.
            return new Response(motivo.slice(0, 200), { status: 500 });
        }
        return new Response(null, { status: 204 });
    },
};
