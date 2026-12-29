import { medido } from "@/modules/mapa/servidor/estado";
import { json } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

export async function GET() {
    const d = await medido();
    return json(d, [d.fuente]);
}
