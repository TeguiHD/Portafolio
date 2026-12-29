import { notFound } from "next/navigation";
import { descripcionFicha, documentoFicha, rutaFicha } from "@/modules/manual/documento";
import { ficha } from "@/modules/manual/fichas";
import { datos, pagina } from "../comun";

export async function GET(_: Request, { params }: { params: Promise<{ ficha: string }> }): Promise<Response> {
    const f = ficha((await params).ficha); if (!f) notFound();
    return pagina(documentoFicha(f, await datos(rutaFicha(f.id), f.titulo, descripcionFicha(f))));
}
