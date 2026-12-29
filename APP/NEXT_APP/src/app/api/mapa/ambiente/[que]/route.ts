import { leeLecturas } from "@/modules/mapa/servidor/ambiente";
import { jsonPor, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Cada estación de aire o radiación, o cada desagüe que vierte ahora, en los países que lo publican. */
export async function GET(_: Request, { params }: { params: Promise<{ que: string }> }) {
    const d = await leeLecturas((await params).que);
    return d ? jsonPor(d, 300) : vacia(404, "public, max-age=60");
}
