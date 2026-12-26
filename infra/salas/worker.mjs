// Salas para jugar de a varios por enlace. Presenta a los jugadores y, si no logran conectarse directo entre ellos
// (WebRTC), les pasa los mensajes. No sabe de juegos: solo reparte, no guarda lo que se dicen y no tiene chat.
//
// wss://devnico.cl/salas/<juego>/<código>?clave=<la del jugador>[&crear=1&max=2]
// Del servidor:   !{"t":"hola","yo":0,"max":2,"estan":[0]}   !{"t":"entra","p":1}   !{"t":"sale","p":1}
//                 <puesto>:<mensaje>  → lo que mandó ese puesto, tal cual
// Cierres: 4001 entraste desde otra pestaña · 4004 la sala no existe · 4009 está llena · 4010 ya hay una con ese código
//          4029 demasiados mensajes · 4030 mensaje muy grande · 4040 la sala venció
export const MAX_MENSAJE = 4096;
export const POR_SEGUNDO = 45;
export const RAFAGA = 120;
export const VACIA_MS = 5 * 60_000;
export const VIDA_MS = 4 * 3_600_000;
const RUTA = /^\/salas\/([a-z][a-z0-9-]{1,30})\/([2-9A-HJKMNP-Z]{6})$/;
const CLAVE = /^[\w-]{16,64}$/;

const no = (status, extra = {}) => new Response(null, { status, headers: { "Cache-Control": "no-store", ...extra } });

/** De quién es el tope: en IPv6 una casa tiene un bloque /64 entero y podría cambiar de dirección en cada pedido. */
export function origen(ip) {
    if (!ip?.includes(":")) return ip || "sin-ip";
    const [a, b] = ip.toLowerCase().split("::"), izq = a ? a.split(":") : [], der = b ? b.split(":") : [];
    const g = b === undefined ? izq : [...izq, ...Array(Math.max(0, 8 - izq.length - der.length)).fill("0"), ...der];
    return `${g.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(":")}::/64`;
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url), m = RUTA.exec(url.pathname);
        if (!m) return no(404);
        if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return no(426, { Upgrade: "websocket" });
        if (request.headers.get("Origin") !== env.ORIGEN) return no(403);
        if (!CLAVE.test(url.searchParams.get("clave") ?? "")) return no(400);
        const ip = origen(request.headers.get("CF-Connecting-IP"));
        if (env.POR_MINUTO && !(await env.POR_MINUTO.limit({ key: ip })).success) return no(429, { "Retry-After": "60" });
        // A la sala solo le llega lo que necesita: ni cookies, ni la dirección de quien entra.
        const dentro = new URL("https://sala/"); for (const k of ["clave", "crear", "max"]) if (url.searchParams.has(k)) dentro.searchParams.set(k, url.searchParams.get(k));
        return env.SALA.get(env.SALA.idFromName(`${m[1]}:${m[2]}`), { locationHint: "sam" }).fetch(new Request(dentro, { headers: { Upgrade: "websocket" } }));
    },
};

export class Sala {
    constructor(ctx) { this.ctx = ctx; this.baldes = new Map(); }

    async fetch(request) {
        const q = new URL(request.url).searchParams, clave = q.get("clave"), par = new WebSocketPair(), [cliente, servidor] = Object.values(par);
        // Los rechazos también aceptan la conexión y la cierran con su código: un 4xx no le llega al JavaScript de la página.
        const rechazar = (codigo, motivo) => { servidor.accept(); servidor.close(codigo, motivo); return new Response(null, { status: 101, webSocket: cliente }); };
        let sala = await this.ctx.storage.get("sala");
        const crear = q.get("crear") === "1";
        if (!sala) {
            if (!crear) return rechazar(4004, "no existe");
            const max = Math.min(8, Math.max(2, Math.trunc(Number(q.get("max"))) || 2));
            sala = { max, vence: Date.now() + VIDA_MS, puestos: [] };
        } else if (crear && !sala.puestos.includes(clave)) return rechazar(4010, "código en uso");
        let yo = sala.puestos.indexOf(clave);
        if (yo < 0) {
            if (sala.puestos.length >= sala.max) return rechazar(4009, "llena");
            yo = sala.puestos.push(clave) - 1;
        }
        await this.ctx.storage.put("sala", sala);
        await this.ctx.storage.setAlarm(sala.vence);
        // La misma persona desde otra pestaña, o volviendo de un corte: se queda la conexión nueva.
        for (const w of this.ctx.getWebSockets(String(yo))) { this.soltar(w); w.close(4001, "otra pestaña"); }
        this.ctx.acceptWebSocket(servidor, [String(yo)]);
        servidor.serializeAttachment({ p: yo });
        this.repartir(yo, `!${JSON.stringify({ t: "entra", p: yo })}`);
        servidor.send(`!${JSON.stringify({ t: "hola", yo, max: sala.max, estan: this.estan() })}`);
        return new Response(null, { status: 101, webSocket: cliente });
    }

    puesto(w) { return w.deserializeAttachment()?.p ?? -1; }
    soltar(w) { w.serializeAttachment(null); }
    vivos() { return this.ctx.getWebSockets().filter((w) => this.puesto(w) >= 0); }
    estan() { return [...new Set(this.vivos().map((w) => this.puesto(w)))].sort(); }
    repartir(de, texto) { for (const w of this.vivos()) if (this.puesto(w) !== de) try { w.send(texto); } catch { /* se está cerrando */ } }

    webSocketMessage(w, dato) {
        const p = this.puesto(w);
        if (p < 0) return;
        if (typeof dato !== "string" || dato.length > MAX_MENSAJE) return this.echar(w, 4030, "mensaje muy grande");
        const ahora = Date.now(), b = this.baldes.get(p) ?? { quedan: RAFAGA, a: ahora };
        b.quedan = Math.min(RAFAGA, b.quedan + ((ahora - b.a) / 1000) * POR_SEGUNDO) - 1; b.a = ahora; this.baldes.set(p, b);
        if (b.quedan < 0) return this.echar(w, 4029, "demasiados mensajes");
        this.repartir(p, `${p}:${dato}`);
    }
    echar(w, codigo, motivo) { const p = this.puesto(w); this.soltar(w); w.close(codigo, motivo); return this.seFue(p); }
    async seFue(p) {
        if (p < 0) return;
        this.repartir(p, `!${JSON.stringify({ t: "sale", p })}`);
        // Vacía: se espera un rato por si vuelven (un corte de señal) y después se borra.
        if (!this.vivos().length) await this.ctx.storage.setAlarm(Date.now() + VACIA_MS);
    }
    async webSocketClose(w, codigo) {
        const p = this.puesto(w); this.soltar(w);
        try { w.close(codigo >= 1000 && codigo < 5000 && ![1004, 1005, 1006, 1015].includes(codigo) ? codigo : 1000); } catch { /* ya cerrada */ }
        await this.seFue(p);
    }
    async webSocketError(w) { const p = this.puesto(w); this.soltar(w); await this.seFue(p); }

    async alarm() {
        const sala = await this.ctx.storage.get("sala");
        if (sala && this.vivos().length && Date.now() < sala.vence) return this.ctx.storage.setAlarm(sala.vence);
        for (const w of this.vivos()) { this.soltar(w); w.close(4040, "venció"); }
        await this.ctx.storage.deleteAll();
    }
}
