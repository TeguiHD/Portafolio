import { origenLimite } from "@/lib/ip-uso";
import { calles } from "@/modules/mapa/servidor/estado";
import { numeros, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
/** Lo propio cambia cuando se rehace el mapa; lo de OpenFreeMap, cuando ellos dicen: un día. Un lugar vacío, una hora: si se equivocan, que dure poco. */
const SEMANA = "public, max-age=604800", DIA = "public, max-age=86400", HORA = "public, max-age=3600";

/**
 * Las calles (`calles`, niveles 0 a 14) y los edificios (`casas`, nivel 15) de cualquier parte del mundo, en .gz. Entran una palabra de dos y tres
 * números: con esto no se puede pedir otra cosa.
 *
 * 404 donde no se tiene tan de cerca o fuera de la cuadrícula; 503 si ahora no se pudo. En los dos la página agranda el mapa de más lejos, y ninguno
 * se guarda: esa tesela puede llegar en un rato o con el próximo despliegue. 204 solo si la fuente dijo que ahí no hay nada.
 */
export async function GET(req: Request, { params }: { params: Promise<{ parte: string; z: string; x: string; y: string }> }) {
    const p = await params, n = numeros(p, "gz");
    // Una sola dirección por tesela, la que guarda la red de distribución: otra forma de escribirla sería una puerta para pedir afuera sin caché.
    if (!n || !p.y.endsWith(".gz") || (p.parte !== "calles" && p.parte !== "casas")) return vacia(404);
    const t = await calles(p.parte, ...n, origenLimite(req.headers));
    if (t === null || t === "no-hay") return vacia(404);
    if (t === "falla") return vacia(503);
    if (t === "vacia") return vacia(204, HORA);
    return new Response(new Uint8Array(t.gz), { headers: { "Content-Type": "application/gzip", "Cache-Control": t.ajena ? DIA : SEMANA, "X-Content-Type-Options": "nosniff", ...(t.ajena && { "X-Mapa-De": "openfreemap" }) } });
}
