import type { Mesa } from "./motor";
import { resolver } from "./solucion";

/** Busca cómo ganar sin trabar la pantalla. */
const ambito = globalThis as unknown as { postMessage(m: unknown): void; addEventListener(t: "message", f: (e: MessageEvent<{ id: number; mesa: Mesa }>) => void): void };
ambito.addEventListener("message", (e) => ambito.postMessage({ id: e.data.id, sol: resolver(e.data.mesa, 60_000) }));
