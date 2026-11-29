import { EmailMessage } from "cloudflare:email";
import { armarCorreo } from "./mime.mjs";

/**
 * Aviso de contacto de nicoholas.dev: recibe {asunto, texto, responderA} de la app (con su clave) y lo envía por Email
 * Routing a la casilla verificada del dueño. El enlace `send_email` solo deja enviar a esa casilla, así que aunque la
 * clave se filtrara, nadie podría usar esto para mandar correo a terceros.
 *
 * Variables (las pone publicar.sh, ninguna vive en el repo): TOKEN (secreto), DE (remitente en nicoholas.dev), PARA
 * (la casilla verificada) y el enlace AVISO.
 */
const LIMITES = { asunto: 200, texto: 8000, responderA: 254 };

async function mismaClave(dada, esperada) {
    const [a, b] = await Promise.all([dada, esperada].map((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
    return crypto.subtle.timingSafeEqual(a, b);
}

export default {
    async fetch(request, env) {
        if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
        if (!env.TOKEN || !(await mismaClave(request.headers.get("authorization") ?? "", `Bearer ${env.TOKEN}`))) {
            return new Response(null, { status: 401 });
        }
        let datos;
        try {
            datos = await request.json();
        } catch {
            return new Response(null, { status: 400 });
        }
        const { asunto, texto, responderA = "" } = datos ?? {};
        if (typeof asunto !== "string" || typeof texto !== "string" || typeof responderA !== "string"
            || !asunto.trim() || asunto.length > LIMITES.asunto || texto.length > LIMITES.texto || responderA.length > LIMITES.responderA) {
            return new Response(null, { status: 400 });
        }
        let crudo;
        try {
            crudo = armarCorreo({ de: env.DE, para: env.PARA, responderA, asunto, texto, id: `${crypto.randomUUID()}@nicoholas.dev`, fecha: new Date() });
        } catch {
            return new Response(null, { status: 400 });
        }
        try {
            await env.AVISO.send(new EmailMessage(env.DE, env.PARA, crudo));
        } catch (e) {
            console.error("envío fallido", e instanceof Error ? e.message : String(e));
            return new Response(null, { status: 502 });
        }
        return new Response(null, { status: 204 });
    },
};
