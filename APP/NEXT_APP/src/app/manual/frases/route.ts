import { documentoFrases, rutaFicha } from "@/modules/manual/documento";
import { DESCRIPCION_FRASES, PESTANA_FRASES } from "@/modules/manual/frases/vista";
import { datos, pagina } from "../comun";

export async function GET(): Promise<Response> {
    return pagina(documentoFrases(await datos(rutaFicha("frases"), PESTANA_FRASES, DESCRIPCION_FRASES)));
}
