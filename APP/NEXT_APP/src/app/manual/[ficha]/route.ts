import { notFound } from "next/navigation";
import { descripcionFicha, documentoFicha, documentoOficial, rutaFicha, SOLO_OFICIAL, textosOficial } from "@/modules/manual/documento";
import { ficha } from "@/modules/manual/fichas";
import { datos, pagina } from "../comun";

export async function GET(_: Request, { params }: { params: Promise<{ ficha: string }> }): Promise<Response> {
    const { ficha: id } = await params, f = ficha(id), o = f ? undefined : SOLO_OFICIAL.find((x) => x.id === id);
    if (o) return pagina(documentoOficial(o, await datos(rutaFicha(id), ...textosOficial(o))));
    if (!f) notFound();
    return pagina(documentoFicha(f, await datos(rutaFicha(f.id), f.titulo, descripcionFicha(f))));
}
