/**
 * Jugar por enlace: una sala en el Worker infra/salas presenta a las personas y, apenas se puede, hablan directo entre
 * ellas (WebRTC). El puesto 0 creó la sala y se conecta con cada uno; si una conexión directa no resulta, esos mensajes
 * pasan por la sala, más lentos. Sirve para cualquier juego: aquí solo viajan textos cortos que cada juego valida.
 */
export const LETRAS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export type EstadoSala = "conectando" | "lista" | "sin-sala" | "llena" | "otra-pestana" | "vencida" | "sin-red";
export interface Oyente { alMensaje(de: number, texto: string): void; alCambiar(): void }
export interface Sala {
    readonly codigo: string;
    estado: EstadoSala;
    /** Mi puesto; −1 mientras no se sabe. */
    yo: number;
    /** Quiénes están, por puesto. */
    estan: Set<number>;
    /** ¿Se habla directo con ese puesto? */
    directa(p: number): boolean;
    /** A todos. Puede perderse o llegar desordenado: cada mensaje tiene que valer por sí solo. */
    enviar(texto: string): void;
    cerrar(): void;
}

const alAzar = (n: number, letras: string) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => letras[x % letras.length]).join("");
export const nuevoCodigo = () => alAzar(6, LETRAS);
/** Lo que alguien escribe o pega: acepta el enlace completo, minúsculas, espacios y guiones. */
export function leerCodigo(texto: string): string | null {
    const t = (/[?#&]sala=([^&#]+)/.exec(texto)?.[1] ?? texto).toUpperCase().replace(/[\s-]/g, "");
    return t.length === 6 && [...t].every((c) => LETRAS.includes(c)) ? t : null;
}
/** La clave de esta pestaña en esta sala: con ella se recupera el puesto después de un corte. */
function claveDe(codigo: string): string {
    const k = `sala:${codigo}`;
    try { const v = sessionStorage.getItem(k) ?? alAzar(24, LETRAS); sessionStorage.setItem(k, v); return v; } catch { return alAzar(24, LETRAS); }
}

const CIERRES: Record<number, EstadoSala> = { 4001: "otra-pestana", 4004: "sin-sala", 4009: "llena", 4010: "sin-sala", 4040: "vencida" };
const HIELO: RTCConfiguration = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };

/** El mismo tope que pone la sala (45 por segundo, 120 de golpe): por la conexión directa nadie más lo cuidaba. */
export function cupoDeMensajes(porSegundo = 45, rafaga = 120): (ahora: number) => boolean {
    let quedan = rafaga, antes: number | null = null;
    return (ahora) => {
        quedan = Math.min(rafaga, quedan + ((ahora - (antes ?? ahora)) / 1000) * porSegundo); antes = ahora;
        if (quedan < 1) return false;
        quedan--; return true;
    };
}

export function abrirSala({ juego, codigo, crear, max = 2, oyente }: { juego: string; codigo: string; crear: boolean; max?: number; oyente: Oyente }): Sala {
    const clave = claveDe(codigo), pares = new Map<number, { pc: RTCPeerConnection; canal: RTCDataChannel | null; cola: RTCIceCandidateInit[] }>();
    let ws: WebSocket | null = null, viva = true, intentos = 0, espera = 0;
    const sala: Sala = {
        codigo, estado: "conectando", yo: -1, estan: new Set(),
        directa: (p) => pares.get(p)?.canal?.readyState === "open",
        enviar(texto) {
            let relevo = false;
            // El puesto 0 habla con todos; los demás, solo con el 0.
            for (const p of sala.estan) {
                if (p === sala.yo || (sala.yo !== 0 && p !== 0)) continue;
                const c = pares.get(p)?.canal;
                if (c?.readyState === "open") { if (c.bufferedAmount < 16_000) try { c.send(texto); } catch { /* se está cerrando */ } } else relevo = true;
            }
            if (relevo && ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 16_000) ws.send(`j${texto}`);
        },
        cerrar() { viva = false; clearTimeout(espera); ws?.close(1000); for (const p of [...pares.keys()]) soltar(p); },
    };
    const avisar = () => { if (viva) oyente.alCambiar(); };
    function soltar(p: number) { const x = pares.get(p); if (!x) return; pares.delete(p); x.canal?.close(); x.pc.close(); }
    const senal = (para: number, d: unknown) => { if (ws?.readyState === WebSocket.OPEN) ws.send(`s${JSON.stringify({ para, d })}`); };

    function par(p: number) {
        soltar(p);
        if (typeof RTCPeerConnection === "undefined") return null;
        const pc = new RTCPeerConnection(HIELO), x: { pc: RTCPeerConnection; canal: RTCDataChannel | null; cola: RTCIceCandidateInit[] } = { pc, canal: null, cola: [] };
        pares.set(p, x);
        const cupo = cupoDeMensajes();
        const usar = (c: RTCDataChannel) => { x.canal = c; c.onopen = c.onclose = avisar; c.onmessage = (e) => { if (viva && typeof e.data === "string" && e.data.length < 4096 && cupo(performance.now())) oyente.alMensaje(p, e.data); }; };
        pc.onicecandidate = (e) => { if (e.candidate) senal(p, { ice: e.candidate.toJSON() }); };
        pc.ondatachannel = (e) => usar(e.channel);
        // Si se corta, quien creó la sala vuelve a intentarlo; mientras, los mensajes pasan por la sala.
        pc.onconnectionstatechange = () => { if (pc.connectionState === "failed" && pares.get(p) === x) { soltar(p); avisar(); if (sala.yo === 0 && sala.estan.has(p)) setTimeout(() => { if (viva && sala.estan.has(p) && !pares.has(p)) void ofrecer(p); }, 4000); } };
        return { x, usar };
    }
    async function ofrecer(p: number) {
        const n = par(p);
        if (!n) return;
        // Sin orden ni reenvíos: en un juego rápido, lo que llega tarde ya no sirve.
        n.usar(n.x.pc.createDataChannel("juego", { ordered: false, maxRetransmits: 0 }));
        await n.x.pc.setLocalDescription();
        senal(p, { sdp: n.x.pc.localDescription!.toJSON() });
    }
    async function atender(de: number, d: { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit }) {
        // Solo se conecta el puesto 0 con los demás: cualquier otra señal se ignora.
        if ((sala.yo === 0) === (de === 0)) return;
        if (d.sdp?.type === "offer" && sala.yo !== 0) {
            const n = par(de);
            if (!n) return;
            await n.x.pc.setRemoteDescription(d.sdp);
            for (const c of n.x.cola.splice(0)) await n.x.pc.addIceCandidate(c);
            await n.x.pc.setLocalDescription();
            senal(de, { sdp: n.x.pc.localDescription!.toJSON() });
        } else if (d.sdp?.type === "answer" && sala.yo === 0) {
            const x = pares.get(de);
            if (!x || x.pc.signalingState !== "have-local-offer") return;
            await x.pc.setRemoteDescription(d.sdp);
            for (const c of x.cola.splice(0)) await x.pc.addIceCandidate(c);
        } else if (d.ice) {
            const x = pares.get(de);
            if (!x) return;
            if (x.pc.remoteDescription) await x.pc.addIceCandidate(d.ice); else if (x.cola.length < 40) x.cola.push(d.ice);
        }
    }

    function conectar(nueva: boolean) {
        const w = new WebSocket(`${location.origin.replace(/^http/, "ws")}/salas/${juego}/${codigo}?clave=${clave}${nueva ? `&crear=1&max=${max}` : ""}`);
        ws = w;
        w.onmessage = (e) => {
            if (!viva || typeof e.data !== "string") return;
            const t = e.data;
            try {
                if (t[0] === "!") {
                    const m = JSON.parse(t.slice(1)) as { t: string; yo?: number; estan?: number[]; p?: number };
                    if (m.t === "hola") { sala.yo = m.yo!; sala.estan = new Set(m.estan); sala.estado = "lista"; intentos = 0; if (sala.yo === 0) for (const p of sala.estan) if (p && !sala.directa(p)) void ofrecer(p).catch(() => undefined); }
                    else if (m.t === "entra") { sala.estan.add(m.p!); if (sala.yo === 0) void ofrecer(m.p!).catch(() => undefined); }
                    else if (m.t === "sale" && !sala.directa(m.p!)) { sala.estan.delete(m.p!); soltar(m.p!); }
                    avisar(); return;
                }
                const de = Number(t[0]), que = t[2], cuerpo = t.slice(3);
                if (t[1] !== ":" || !Number.isInteger(de)) return;
                if (que === "j") oyente.alMensaje(de, cuerpo);
                else if (que === "s") { const { para, d } = JSON.parse(cuerpo) as { para: number; d: object }; if (para === sala.yo) void atender(de, d).catch(() => undefined); }
            } catch { /* un mensaje mal formado se ignora */ }
        };
        w.onclose = (e) => {
            if (!viva || ws !== w) return;
            const final = CIERRES[e.code];
            if (final) { sala.estado = final; avisar(); return; }
            // Se cayó la señal: varios intentos, cada vez más espaciados. La conexión directa puede seguir viva mientras.
            if (++intentos > 6) { sala.estado = "sin-red"; avisar(); return; }
            if (sala.estado === "lista") { sala.estado = "conectando"; avisar(); }
            espera = window.setTimeout(() => conectar(nueva && sala.yo < 0), Math.min(8000, 400 * 2 ** intentos));
        };
    }
    conectar(crear);
    return sala;
}
