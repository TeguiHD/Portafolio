import { DESCRIPCION_COMIDA, PESTANA_COMIDA } from "@/modules/manual/comida/vista";
import { documentoComida, rutaFicha } from "@/modules/manual/documento";
import { datos, pagina } from "../comun";

export async function GET(): Promise<Response> {
    return pagina(documentoComida(await datos(rutaFicha("comida"), PESTANA_COMIDA, DESCRIPCION_COMIDA)));
}
