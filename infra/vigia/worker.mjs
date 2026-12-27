import { DurableObject } from "cloudflare:workers";
import { EmailMessage } from "cloudflare:email";
import { armarCorreo } from "./mime.mjs";
import { NUEVO, leer, paso } from "./logica.mjs";

/**
 * Vigía de devnico.cl: cada dos minutos pregunta desde afuera si el sitio responde y escribe a su dueño cuando deja de hacerlo
 * y cuando vuelve. Vive fuera del sitio a propósito: lo que se cae no puede avisar que se cayó.
 *
 * Variables (las pone publicar.sh, ninguna vive en el repo): PARA y DE (correos), URL (qué se revisa), TOKEN (para leer el estado).
 */
async function revisar(url) {
    const antes = Date.now();
    try {
        const r = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "vigia-devnico/1.0", "cache-control": "no-store" } });
        const cuerpo = await r.json().catch(() => null);
        return { ...leer(r.status, cuerpo), ms: Date.now() - antes };
    } catch { return { bien: false, motivo: "no contestó en 10 segundos", ms: Date.now() - antes }; }
}

export class Estado extends DurableObject {
    leer() { return this.ctx.storage.get("estado").then((e) => e ?? NUEVO); }
    /** El correo sale antes de guardar: si no sale, la próxima revisión lo intenta de nuevo. */
    async anotar(revision) {
        const { estado, correo } = paso(await this.leer(), revision, Date.now());
        if (correo) {
            const { DE: de, PARA: para, ENSAYO } = this.env;
            const crudo = armarCorreo({ de, para, asunto: `${ENSAYO ? "[Ensayo] " : ""}${correo.asunto}`, texto: correo.texto, id: `${crypto.randomUUID()}@devnico.cl`, fecha: new Date() });
            await this.env.AVISO.send(new EmailMessage(de, para, crudo));
        }
        await this.ctx.storage.put("estado", estado);
        return estado;
    }
}
const elEstado = (env) => env.ESTADO.get(env.ESTADO.idFromName("sitio"));

async function mismaClave(dada, esperada) {
    const [a, b] = await Promise.all([dada, esperada].map((s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
    return crypto.subtle.timingSafeEqual(a, b);
}

export default {
    async scheduled(_evento, env) { await elEstado(env).anotar(await revisar(env.URL)); },
    /** Solo para su dueño: cómo está y los últimos cortes. */
    async fetch(request, env) {
        if (!env.TOKEN || !(await mismaClave(request.headers.get("authorization") ?? "", `Bearer ${env.TOKEN}`))) return new Response(null, { status: 401 });
        return Response.json(await elEstado(env).leer(), { headers: { "cache-control": "no-store" } });
    },
};
