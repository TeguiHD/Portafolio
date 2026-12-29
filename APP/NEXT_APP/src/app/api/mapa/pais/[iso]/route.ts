import { esPais } from "@/modules/mapa/pais/paises";
import { medidoEn } from "@/modules/mapa/servidor/estado";
import { paisAhora } from "@/modules/mapa/servidor/pais";
import { jsonPor, vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";

/** Qué pasa ahora en un país, por sus dos letras: fuego, sismos, lo más grave, caminos cerrados y lo que miden sus aeropuertos. */
export async function GET(_: Request, { params }: { params: Promise<{ iso: string }> }) {
    const { iso } = await params, d = esPais(iso) ? await paisAhora(iso, medidoEn) : null;
    if (!d) return vacia(404, "public, max-age=3600");
    const falta = d.sismos.estado === "sin-dato" || d.graves.estado === "sin-dato" || d.medido.fuente.falla;
    return jsonPor(d, falta ? 15 : 300);
}
