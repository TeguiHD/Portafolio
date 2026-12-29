import { tiempoMundo } from "@/modules/mapa/servidor/planeta";
import { jsonPor } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** El pronóstico del mundo: qué corrida es, de qué horas y las ciudades con más calor, frío, viento y lluvia. */
export async function GET() {
    const d = await tiempoMundo();
    return jsonPor(d, d.tiempo ? 300 : 15);
}
