import { dura, planeta } from "@/modules/mapa/servidor/planeta";
import { jsonPor } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Lo más grave, los sismos, los avisos de tsunami y dónde hay más focos de calor en todo el mundo. */
export async function GET() {
    const d = await planeta();
    return jsonPor(d, dura(d));
}
