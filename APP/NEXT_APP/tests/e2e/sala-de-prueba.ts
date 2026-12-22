import type { BrowserContext } from "@playwright/test";
// @ts-expect-error La sala de prueba es JavaScript sin tipos: corre el código real del Worker en memoria.
import { mesa } from "../../../../infra/salas/mesa-de-prueba.mjs";

type Punta = { alEnviar: (t: string) => void; alCerrar: (codigo: number, motivo: string) => void; recibido: string[]; cierre: { codigo: number; motivo: string } | null };
/** Todas las páginas de la prueba comparten una sala por código, como en producción. */
export function salas(juego: string) {
    const mesas = new Map<string, ReturnType<typeof mesa>>();
    return async (ctx: BrowserContext) => ctx.routeWebSocket(new RegExp(`/salas/${juego}/`), async (ws) => {
        const u = new URL(ws.url()), codigo = u.pathname.split("/").pop()!, m = mesas.get(codigo) ?? mesa();
        mesas.set(codigo, m);
        const antes: string[] = []; let punta: Punta | null = null;
        ws.onMessage((t) => { if (punta) m.decir(punta, String(t)); else antes.push(String(t)); });
        ws.onClose(() => { if (punta) void m.salir(punta); });
        const w: Punta = await m.entrar(u.searchParams.get("clave"), u.search.replace(/^\?clave=[^&]+/, ""));
        for (const t of w.recibido) ws.send(t);
        w.alEnviar = (t) => ws.send(t); w.alCerrar = (code, reason) => void ws.close({ code, reason });
        if (w.cierre) { await ws.close({ code: w.cierre.codigo, reason: w.cierre.motivo }); return; }
        punta = w; for (const t of antes) m.decir(w, t);
    });
}
