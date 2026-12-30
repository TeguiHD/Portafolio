import { aurora } from "@/modules/mapa/servidor/planeta";
import { jsonPor } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Dónde podría verse una aurora dentro de una hora, en todo el mundo. */
export async function GET() {
    const a = await aurora();
    return jsonPor(a, a.valores ? 300 : 15);
}
