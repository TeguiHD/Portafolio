import { calles } from "@/modules/mapa/servidor/estado";
import { numeros, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
/** Cambia cuando se rehace el mapa. */
const SEMANA = "public, max-age=604800";

/**
 * Las calles (`calles`, niveles 0 a 14) y los edificios (`casas`, nivel 15) de los archivos propios, en .gz. Entran una palabra de dos y tres
 * números: con esto no se puede pedir otra cosa.
 *
 * 404 donde no se tiene tan de cerca o fuera de la cuadrícula; 503 si ahora no se pudo. En los dos la página agranda el mapa de más lejos, y ninguno
 * se guarda: esa tesela puede llegar en un rato o con el próximo despliegue.
 */
export async function GET(_: Request, { params }: { params: Promise<{ parte: string; z: string; x: string; y: string }> }) {
    const p = await params, n = numeros(p, "gz");
    // Una sola dirección por tesela, la que guarda la red de distribución: otra forma de escribirla se saltaría la caché.
    if (!n || !p.y.endsWith(".gz") || (p.parte !== "calles" && p.parte !== "casas")) return vacia(404);
    const t = await calles(p.parte, ...n);
    if (t === null || t === "no-hay") return vacia(404);
    if (t === "falla") return vacia(503);
    return new Response(new Uint8Array(t), { headers: { "Content-Type": "application/gzip", "Cache-Control": SEMANA, "X-Content-Type-Options": "nosniff" } });
}
