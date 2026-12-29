import { hoy } from "@/modules/mapa/servidor/estado";
import { json } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

export async function GET() {
    const d = await hoy();
    return json(d, [d.fuentes.focos, d.fuentes.viento]);
}
