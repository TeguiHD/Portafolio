/**
 * Pedirle una jugada al bot, que piensa en un Web Worker. Nunca deja la partida esperando para siempre:
 * - se usa la respuesta «final» del Worker;
 * - si al cumplirse el tiempo solo llegaron respuestas «parcial» (la mejor jugada tras cada profundidad), la última;
 * - si no llegó nada, o no hay Worker, la jugada de respaldo.
 * Y nunca se entrega antes de una pausa mínima desde el pedido (350 ms), para que se note que el bot jugó.
 *
 * Cada pedido lleva un id que el Worker devuelve: una respuesta tardía de un pedido anterior no se confunde con la nueva.
 */
export type MensajeBot<J> =
    | { tipo: "parcial"; jugada: J; profundidad: number; id?: number }
    | { tipo: "final"; jugada: J; id?: number };

export interface CanalBot {
    postMessage(m: unknown): void;
    addEventListener(t: "message", f: (e: MessageEvent) => void): void;
    removeEventListener(t: "message", f: (e: MessageEvent) => void): void;
}

export interface Reloj { ahora(): number; esperar(ms: number): Promise<void> }

const relojReal: Reloj = {
    ahora: () => performance.now(),
    esperar: (ms) => new Promise((listo) => setTimeout(listo, ms)),
};

let ultimoId = 0;

export function pedirJugada<J>(
    canal: CanalBot | null,
    pedido: { posicion: unknown; nivel: string; limiteMs: number },
    opciones: { respaldo: J; pausaMinMs?: number; reloj?: Reloj },
): Promise<J> {
    const reloj = opciones.reloj ?? relojReal;
    const pausa = opciones.pausaMinMs ?? 350;
    const inicio = reloj.ahora();
    const id = ++ultimoId;

    return new Promise<J>((entregar) => {
        let ultima: { jugada: J } | null = null;
        let terminado = false;

        const terminar = (jugada: J) => {
            if (terminado) return;
            terminado = true;
            canal?.removeEventListener("message", oir);
            const falta = pausa - (reloj.ahora() - inicio);
            if (falta > 0) void reloj.esperar(falta).then(() => entregar(jugada));
            else entregar(jugada);
        };
        const oir = (e: MessageEvent) => {
            const m = e.data as MensajeBot<J> | null;
            if (!m || typeof m !== "object" || m.id !== id) return;
            if (m.tipo === "parcial") ultima = { jugada: m.jugada };
            else if (m.tipo === "final") terminar(m.jugada);
        };

        if (canal) {
            canal.addEventListener("message", oir);
            try {
                canal.postMessage({ ...pedido, id });
            } catch {
                // Un Worker que no acepta el mensaje cuenta como mudo: decide el tiempo límite.
            }
        }
        void reloj.esperar(pedido.limiteMs).then(() => terminar(ultima ? ultima.jugada : opciones.respaldo));
    });
}
