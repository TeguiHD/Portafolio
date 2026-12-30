/** Lo que la ruta entrega: por turnos y con tope de espera. No anota nada: ni el punto, ni quién lo pidió, ni si salió bien. */
import indice from "../datos/indice.json" with { type: "json" };
import { INICIO } from "../enlace";
import { jpeg } from "./jpeg";
import { enChile } from "../lugares";
import { arma, CABECERA_OTRA, CABECERA_PUNTO, escribePunto, leeOtra, leePunto, type Otra, type Punto } from "./paquete";
import { LADO } from "./par";
import { dosFotos, fechaDe } from "./servidor";
import { Lleno, tasa, turnos } from "./turnos";

/** Una persona a la vez y cuatro esperando: así todo esto junto ocupa menos de 120 MB. Las demás reciben un «vuelve en un rato». */
const turno = turnos(1, 4);
/** Por cada lugar se bajan unos 6 MB para entregar 0,2. Con este tope por hora, sumando a todos, insistir no sirve para gastar más que eso. */
const cupo = tasa(240, 3_600_000);

export async function paquete(p: Punto, otra: Otra | null = null, trae: typeof dosFotos = dosFotos): Promise<Uint8Array<ArrayBuffer>> {
    const x = await trae(p.lat, p.lon, undefined, undefined, otra); if (typeof x === "string") return arma(x);
    const cara = (f: typeof x.antes) => ({ fecha: fechaDe(f.escena), jpeg: jpeg(f.pixeles, LADO, LADO, 80) });
    return arma({ antes: cara(x.antes), despues: cara(x.despues), donde: x.donde });
}

/**
 * Los lugares que la propia página ofrece (Santiago y los hallazgos) se guardan un día: son los mismos para todos y no dicen qué buscó nadie.
 * Ningún otro lugar se guarda, ni siquiera en memoria.
 */
const FIJOS = new Map<string, { hasta: number; b: Promise<Uint8Array<ArrayBuffer>> } | null>([INICIO.en!, ...indice.entradas.flatMap((e) => (e.lugar ? [{ lat: e.lugar[0]!, lon: e.lugar[1]! }] : []))].map((p) => [escribePunto(p), null]));
/** `hace` se cambia solo en las pruebas. */
export async function entrega(p: Punto, seFue: () => boolean, otra: Otra | null = null, ahora = Date.now(), hace: typeof paquete = paquete): Promise<Uint8Array<ArrayBuffer>> {
    const k = escribePunto(p), g = otra ? undefined : FIJOS.get(k); if (g && ahora < g.hasta) return g.b;
    cupo(ahora); const b = turno(async () => { if (g === undefined && seFue()) throw new Error("ya no espera nadie"); return hace(p, otra); });
    if (g !== undefined) { FIJOS.set(k, { hasta: ahora + 86_400_000, b }); b.catch(() => FIJOS.set(k, null)); }
    return b;
}

const FIJAS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const sin = (status: number, mas = {}) => new Response(null, { status, headers: { ...FIJAS, ...mas } });
/** La respuesta de la ruta. Repite de qué punto es: la dirección es la misma para todos, y así la página nota si le llegó la de otro. `da` se cambia solo en las pruebas. */
export async function responde(req: Request, da: typeof entrega = entrega): Promise<Response> {
    // Las fotos son la prueba del mapa de cambios, que llega hasta donde llega Chile continental.
    const p = leePunto(req.headers.get(CABECERA_PUNTO)), otra = leeOtra(req.headers.get(CABECERA_OTRA)); if (!p || otra === undefined || !enChile(p.lat, p.lon)) return sin(400);
    try {
        return new Response(await da(p, () => req.signal.aborted, otra), { headers: { ...FIJAS, "Content-Type": "application/octet-stream", [CABECERA_PUNTO]: escribePunto(p) } });
    } catch (e) {
        return e instanceof Lleno ? sin(503, { "Retry-After": "60" }) : sin(502);
    }
}
