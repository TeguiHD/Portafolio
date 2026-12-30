// Lee lo que alguien escribió en /ia/lapiz: recibe la imagen de los trazos (PNG, negro sobre blanco) y devuelve el texto
// que ve Mistral Small 3.1 en Workers AI. Solo el dibujo llega aquí (nunca el video), y no se guarda.
//
// POST https://devnico.cl/api/ia/leer   Content-Type: image/png   →   200 { texto }   (texto "" si no hay nada legible)
// Errores: 403 otro origen · 405 otro método · 413 muy grande · 415 no es PNG · 400 PNG inválido · 429 límite por minuto o por día · 503 el modelo.
export const MODELO = "@cf/mistralai/mistral-small-3.1-24b-instruct";
export const MAX_BYTES = 300_000;
/** Lo que manda la página. El modelo cobra por tamaño: una de 1024 × 1024 gasta varias veces más. */
const ANCHO = 512, ALTO = 256;
/** Lecturas por día (UTC, como la cuota de Workers AI, que es una para toda la cuenta): de una misma casa y entre todas. El resto es para el panel. */
export const POR_DIA = { casa: 40, todas: 500 };
const DIA_MS = 86_400_000, SE_ACABARON = "Se acabaron las lecturas de hoy. Vuelve a probar mañana.";
const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const INSTRUCCION = "Lees texto escrito a mano en español: letras, números o palabras trazadas con el dedo, a veces temblorosas. "
    + "Respondes solo con el texto, tal como está escrito, sin comillas ni explicación. Si no hay texto legible, respondes: ?";

const json = (cuerpo, status, extra = {}) => new Response(JSON.stringify(cuerpo), {
    status,
    headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...extra,
    },
});

/** La respuesta del modelo, limpia: sin comillas ni espacios de más, solo letras, números y puntuación, hasta 80. */
export function limpiarLectura(t) {
    let s = String(t ?? "").replace(/\s+/g, " ").trim();
    s = s.replace(/^["'«“”‘’`]+|["'«»“”‘’`]+$/g, "").trim();
    if (s === "?" || s === "¿?") return "";
    s = s.replace(/[^\p{L}\p{N} .,;:¿?¡!'()-]/gu, "").replace(/\s+/g, " ").trim();
    return s.slice(0, 80);
}

function base64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(s);
}

/** ¿Es un PNG de verdad y no más grande que el de la página? (firma, cabecera IHDR y lados). */
export function pngValido(b) {
    if (b.length < 33 || !FIRMA_PNG.every((x, i) => b[i] === x)) return false;
    if (String.fromCharCode(...b.subarray(12, 16)) !== "IHDR") return false;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    // Una sola cabecera, y primera: con dos, hay lectores que se quedan con los lados de la segunda.
    for (let p = 8, i = 0; p + 8 <= b.length; p += 12 + v.getUint32(p), i++) if ((String.fromCharCode(...b.subarray(p + 4, p + 8)) === "IHDR") !== (i === 0)) return false;
    const ancho = v.getUint32(16), alto = v.getUint32(20);
    return ancho > 0 && alto > 0 && ancho <= ANCHO && alto <= ALTO;
}

/** De quién es el tope: en IPv6, de la red /48. Una casa puede cambiar de dirección en cada pedido, y tener hasta 256 redes /64. */
export function origen(ip) {
    if (!ip?.includes(":")) return ip || "sin-ip";
    const [a, b] = ip.toLowerCase().split("::"), izq = a ? a.split(":") : [], der = b ? b.split(":") : [];
    const g = b === undefined ? izq : [...izq, ...Array(Math.max(0, 8 - izq.length - der.length)).fill("0"), ...der];
    return `${g.slice(0, 3).map((x) => parseInt(x, 16).toString(16)).join(":")}::/48`;
}

const huella = async (texto) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)))].slice(0, 8).map((x) => x.toString(16).padStart(2, "0")).join("");

/**
 * La cuenta del día, en un Durable Object: es una sola para todos los centros de datos. De cada casa guarda una huella hecha con una sal al azar que
 * dura lo mismo que la cuenta, y a las 00:00 UTC se borra todo.
 */
export class Cupo {
    constructor(ctx) { this.ctx = ctx; ctx.blockConcurrencyWhile(async () => { this.cuenta = await ctx.storage.get("cuenta"); }); }
    /** Recibe de quién es la lectura. 204: contada, puede leer. 429: hoy no quedan. */
    async fetch(request) {
        const casa = await request.text(), dia = Math.floor(Date.now() / DIA_MS);
        if (this.cuenta?.dia !== dia) this.cuenta = { dia, sal: crypto.randomUUID(), todas: 0, casas: {} };
        // Entre mirar la cuenta y sumarle no se espera nada: dos lecturas a la vez no pueden ver el mismo número.
        const c = this.cuenta, quien = await huella(c.sal + casa), suyas = c.casas[quien] ?? 0;
        if (suyas >= POR_DIA.casa || c.todas >= POR_DIA.todas) return new Response(null, { status: 429 });
        c.casas[quien] = suyas + 1; c.todas++;
        if (c.todas === 1) await this.ctx.storage.setAlarm((dia + 1) * DIA_MS);
        await this.ctx.storage.put("cuenta", this.cuenta);
        return new Response(null, { status: 204 });
    }
    async alarm() { this.cuenta = undefined; await this.ctx.storage.deleteAll(); }
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname !== "/api/ia/leer") return json({ error: "No existe." }, 404);
        if (request.method !== "POST") return json({ error: "Solo POST." }, 405, { Allow: "POST" });
        if (request.headers.get("origin") !== env.ORIGEN) return json({ error: "Origen no permitido." }, 403);
        if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("image/png")) return json({ error: "Se espera una imagen PNG." }, 415);
        const largo = Number(request.headers.get("content-length"));
        if (Number.isFinite(largo) && largo > MAX_BYTES) return json({ error: "La imagen es muy grande." }, 413);

        const ip = origen(request.headers.get("cf-connecting-ip"));
        const [porIp, todos] = await Promise.all([env.POR_IP.limit({ key: ip }), env.TODOS.limit({ key: "todos" })]);
        if (!porIp.success || !todos.success) {
            return json({ error: "Muchas lecturas seguidas: espera un minuto y vuelve a intentarlo." }, 429, { "Retry-After": "60" });
        }

        const datos = new Uint8Array(await request.arrayBuffer());
        if (datos.length > MAX_BYTES) return json({ error: "La imagen es muy grande." }, 413);
        if (!pngValido(datos)) return json({ error: "La imagen no es un PNG válido." }, 400);

        try {
            // Se cuenta antes de leer: si la cuenta no contesta, tampoco se lee.
            const cupo = await env.CUPO.get(env.CUPO.idFromName("lecturas"), { locationHint: "sam" }).fetch("https://cupo/", { method: "POST", body: ip });
            if (cupo.status === 429) return json({ error: SE_ACABARON }, 429);
            const r = await env.AI.run(MODELO, {
                messages: [
                    { role: "system", content: INSTRUCCION },
                    { role: "user", content: [{ type: "text", text: "¿Qué dice?" }, { type: "image_url", image_url: { url: `data:image/png;base64,${base64(datos)}` } }] },
                ],
                max_tokens: 40,
                temperature: 0,
            });
            const texto = r?.response ?? r?.choices?.[0]?.message?.content ?? "";
            return json({ texto: limpiarLectura(texto) }, 200);
        } catch (e) {
            // 4006 (o 3036): se acabó la cuota gratis del día, que es una sola para toda la cuenta.
            if (/\b(4006|3036)\b|daily free allocation/i.test(String(e?.message ?? e))) return json({ error: SE_ACABARON }, 429);
            return json({ error: "No se pudo leer ahora. Vuelve a intentarlo en un rato." }, 503);
        }
    },
};
