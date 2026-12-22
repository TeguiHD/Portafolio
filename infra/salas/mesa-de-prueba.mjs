// Una sala en memoria con el código de verdad, para las pruebas (Node y Playwright): simula lo que pone Cloudflare.
import { Sala } from "./worker.mjs";

/** Una punta de la conexión. `alEnviar` recibe lo que el servidor manda; `alCerrar`, el código. */
export class Punta {
    constructor() { this.recibido = []; this.cierre = null; this.nota = null; this.alEnviar = null; this.alCerrar = null; }
    accept() {}
    send(t) { if (this.cierre) throw new Error("cerrada"); this.recibido.push(t); this.alEnviar?.(t); }
    close(codigo, motivo = "") { if (this.cierre) return; this.cierre = { codigo, motivo }; this.alCerrar?.(codigo, motivo); }
    serializeAttachment(v) { this.nota = structuredClone(v); }
    deserializeAttachment() { return this.nota; }
}

export function mesa() {
    const datos = new Map(), puntas = [], reloj = { alarma: null };
    const ctx = {
        storage: { get: async (k) => structuredClone(datos.get(k)), put: async (k, v) => void datos.set(k, structuredClone(v)), deleteAll: async () => datos.clear(), setAlarm: async (t) => { reloj.alarma = t; } },
        acceptWebSocket: (w, marcas) => { w.marcas = marcas; puntas.push(w); },
        getWebSockets: (marca) => puntas.filter((w) => !w.cierre && (!marca || w.marcas.includes(marca))),
    };
    const sala = new Sala(ctx);
    let ultima;
    // En Cloudflare, Response admite 101 y webSocket; en Node no.
    const conMundo = async (f) => {
        const R = globalThis.Response, P = globalThis.WebSocketPair;
        globalThis.WebSocketPair = class { constructor() { ultima = new Punta(); this[0] = {}; this[1] = ultima; } };
        globalThis.Response = class { constructor(_, i) { this.status = i.status; } };
        try { return await f(); } finally { globalThis.Response = R; globalThis.WebSocketPair = P; }
    };
    return {
        sala, reloj, datos,
        entrar: async (clave, extra = "") => { await conMundo(() => sala.fetch(new Request(`https://sala/?clave=${clave}${extra}`))); return ultima; },
        decir: (w, t) => sala.webSocketMessage(w, t),
        salir: async (w, codigo = 1000) => { w.cierre ??= { codigo, motivo: "" }; await sala.webSocketClose(w, codigo); },
    };
}
