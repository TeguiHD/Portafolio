import { DESCRIPCION, documentoManual, RUTA_MANUAL, TITULO } from "@/modules/manual/documento";
import { datos, pagina } from "./comun";

export const GET = async (): Promise<Response> => pagina(documentoManual(await datos(RUTA_MANUAL, TITULO, DESCRIPCION)));
