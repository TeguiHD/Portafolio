import { temporada } from "@/modules/temporadas/calendario";
import { manifiesto } from "@/modules/temporadas/manifiesto";

/**
 * El manifiesto de la app, con los íconos de la temporada vigente (src/modules/temporadas/manifiesto.ts).
 * Se calcula en cada petición (la fecha manda) y se guarda una hora: al cambiar de temporada, Chrome lo ve a más tardar
 * en la siguiente revisión del día.
 */
export const dynamic = "force-dynamic";

export function GET() {
    return new Response(JSON.stringify(manifiesto(temporada())), {
        headers: {
            "Content-Type": "application/manifest+json; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
        },
    });
}
