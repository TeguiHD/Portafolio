import { abrirGz } from "@/lib/abrir-gz";
import { abrir, partir, type Diccionario, type Pedazo } from "./partir";

/** Baja el diccionario una vez y parte lo que se escribe. Va aparte porque abrir 200 mil pedazos traba la página en un equipo lento. */
export type AlPartidor = { id: number; texto: string };
export type DelPartidor = { id: number; pedazos: Pedazo[] } | { falla: true };
const ctx = self as unknown as { postMessage(m: DelPartidor): void; onmessage: ((e: MessageEvent<AlPartidor>) => void) | null };
let dicc: Promise<Diccionario> | null = null;
const bajar = async (): Promise<Diccionario> => abrir(await abrirGz("/investigacion/pedazos-o200k.bin.gz"));
ctx.onmessage = async ({ data: m }) => {
    try { const d = await (dicc ??= bajar()); ctx.postMessage({ id: m.id, pedazos: partir(m.texto, d) }); } catch { dicc = null; ctx.postMessage({ falla: true }); }
};
