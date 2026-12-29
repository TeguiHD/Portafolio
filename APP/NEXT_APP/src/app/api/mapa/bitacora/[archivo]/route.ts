import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { vacia } from "@/modules/mapa/servidor/respuesta";

export const dynamic = "force-dynamic";
/** La carpeta la llena una vez al día un paso aparte; aquí solo se lee. El comentario evita que la compilación la copie junto al servidor. */
const CARPETA = process.env.BITACORA_DIR ?? join(/* turbopackIgnore: true */ process.cwd(), "public", "mapa", "bitacora");
const SEMANA = "public, max-age=604800, immutable", RATO = "public, max-age=300";

/** Un archivo de la bitácora diaria, o su índice. Sin bitácora el índice es `null`: la página no ofrece fechas y no hay un error en la consola. */
export async function GET(req: Request, { params }: { params: Promise<{ archivo: string }> }) {
    const { archivo } = await params;
    if (archivo === "indice.json") {
        const t = await readFile(join(CARPETA, archivo), "utf8").catch(() => "null");
        return new Response(t, { headers: { "Content-Type": "application/json", "Cache-Control": RATO, "X-Content-Type-Options": "nosniff" } });
    }
    // Solo los nombres que arma la bitácora: nada de la dirección llega a otra carpeta.
    if (!/^[a-z0-9]{3,12}-\d{4}(-[1-4])?\.bin\.gz$/.test(archivo)) return vacia(404, RATO);
    const ruta = join(CARPETA, archivo), s = await stat(ruta).catch(() => null);
    if (!s?.isFile()) return vacia(404, RATO);
    // Con la versión en la dirección el contenido no cambia nunca: el índice nombra otra cuando hay datos nuevos.
    return new Response(Readable.toWeb(createReadStream(ruta)) as ReadableStream, { headers: { "Content-Type": "application/gzip", "Content-Length": String(s.size), "Cache-Control": new URL(req.url).searchParams.has("v") ? SEMANA : RATO, "X-Content-Type-Options": "nosniff" } });
}
