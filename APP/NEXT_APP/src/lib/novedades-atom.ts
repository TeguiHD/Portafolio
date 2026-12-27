import { SITE_NAME, SITE_URL } from "@/lib/seo/metadata";
import type { Novedad } from "./novedades";

export const RUTA_NOVEDADES = "/novedades.xml";
const limpio = (t: string) => t.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const hora = (fecha: string) => `${fecha}T12:00:00Z`;

/** En un lector de noticias el nombre solo («Voz») no dice qué es. */
const QUE_ES: Partial<Record<Novedad["tipo"], string>> = { IA: ", IA en el navegador", Juego: ", un juego" };

/** La fuente para lectores de noticias, en Atom (RFC 4287). */
export function atom(novedades: readonly Novedad[]): string {
    const entradas = novedades.map((n) => `  <entry>
    <title>${limpio(n.titulo)}${QUE_ES[n.tipo] ?? ""}</title>
    <link href="${SITE_URL}${n.ruta}"/>
    <id>${SITE_URL}${n.ruta}</id>
    <updated>${hora(n.fecha)}</updated>
    <category term="${limpio(n.tipo)}"/>
    <summary>${limpio(n.resumen)}</summary>
  </entry>`).join("\n");
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="es-CL">
  <title>devnico: lo último que publiqué</title>
  <subtitle>Estudios, inteligencia artificial en el navegador, juegos y el Índice de la Web Chilena.</subtitle>
  <link href="${SITE_URL}${RUTA_NOVEDADES}" rel="self" type="application/atom+xml"/>
  <link href="${SITE_URL}/blog"/>
  <id>${SITE_URL}/</id>
  <updated>${hora(novedades[0]?.fecha ?? "2026-12-26")}</updated>
  <author><name>${limpio(SITE_NAME)}</name><uri>${SITE_URL}/sobre-mi</uri></author>
${entradas}
</feed>
`;
}
