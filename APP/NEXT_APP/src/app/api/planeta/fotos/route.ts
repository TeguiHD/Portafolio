import { responde } from "@/modules/planeta/fotos/entrega";

export const dynamic = "force-dynamic";

/**
 * Dos fotos de satélite de un punto, una antigua y una reciente. El punto llega en una cabecera, con dos decimales a lo más, y es lo único que se
 * recibe: a qué servidores se pide lo decide el módulo. Una página ajena no puede llamar aquí, porque la cabecera obliga al navegador a preguntar antes.
 */
export const GET = (req: Request) => responde(req);
