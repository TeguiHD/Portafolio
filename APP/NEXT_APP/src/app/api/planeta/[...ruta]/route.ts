import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { esArchivo } from "@/modules/planeta/archivos";

export const dynamic = "force-dynamic";
/** 107 MB en una carpeta aparte, que se rehace una vez al mes. El comentario evita que la compilación la copie junto al servidor. */
const CARPETA = process.env.PLANETA_DIR ?? join(/* turbopackIgnore: true */ process.cwd(), "public", "planeta", "datos");
const SIEMPRE = "public, max-age=31536000, immutable", RATO = "public, max-age=300";
const nada = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** Las versiones que hay ahora en la carpeta. Con otra no se guarda: una copia de hoy no puede quedar puesta bajo la dirección de mañana. */
const lee = async (ruta: string) => JSON.parse(await readFile(join(CARPETA, ruta), "utf8"));
const versiones = async (ruta: string): Promise<string[]> => { try { if (ruta.startsWith("paisaje/")) return [String((await lee("paisaje/indice.json")).anios[1])]; const i = await lee("indice.json"); return [i.base, i.reciente]; } catch { return []; } };

/** Los archivos de /planeta. La versión va en la dirección: con ella el contenido no cambia nunca y queda guardado en el equipo. */
export async function GET(req: Request, { params }: { params: Promise<{ ruta: string[] }> }) {
    const ruta = (await params).ruta.join("/");
    if (ruta === "indice.json") {
        const t = await readFile(join(CARPETA, ruta), "utf8").catch(() => null);
        return t ? new Response(t, { headers: { "Content-Type": "application/json", "Cache-Control": RATO, "X-Content-Type-Options": "nosniff" } }) : nada();
    }
    if (!esArchivo(ruta)) return nada();
    const donde = join(CARPETA, ruta), s = await stat(donde).catch(() => null);
    if (!s?.isFile()) return nada();
    const zip = ruta.endsWith(".zip"), v = new URL(req.url).searchParams.get("v");
    return new Response(Readable.toWeb(createReadStream(donde)) as ReadableStream, {
        headers: {
            "Content-Type": zip ? "application/zip" : "application/gzip", "Content-Length": String(s.size), "X-Content-Type-Options": "nosniff",
            "Cache-Control": v && (await versiones(ruta)).includes(v) ? SIEMPRE : RATO,
            ...(zip && { "Content-Disposition": `attachment; filename="planeta-${ruta.slice(9)}"` }),
        },
    });
}
