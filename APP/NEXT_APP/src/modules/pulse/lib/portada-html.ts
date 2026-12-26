import { atributo, bloques, etiquetas } from "@/lib/html-ajeno";
import { decodeHtmlEntities, stripHtml } from "@/modules/pulse/lib/server-utils";

/** La imagen y la entradilla que declara una página de noticias. La página es de cualquiera: ver html-ajeno. */

function contenidoDeMeta(metas: string[], nombres: string[]): string {
  for (const nombre of nombres) {
    const meta = metas.find((m) => [atributo(m, "property"), atributo(m, "name")].some((v) => v?.trim().toLowerCase() === nombre));
    const valor = meta ? atributo(meta, "content")?.trim() : "";
    if (valor) return decodeHtmlEntities(valor);
  }
  return "";
}

const direccion = (v: unknown): string => (typeof v === "string" ? v : v && typeof v === "object" && typeof (v as { url?: unknown }).url === "string" ? (v as { url: string }).url : "");

function imagenDeJsonLd(html: string): string {
  for (const { apertura, dentro } of bloques(html, "script", 40)) {
    if (atributo(apertura, "type")?.toLowerCase() !== "application/ld+json") continue;
    try {
      const leido: unknown = JSON.parse(dentro.trim());
      for (const item of Array.isArray(leido) ? leido : [leido]) {
        const imagen = (item as { image?: unknown } | null)?.image;
        const url = direccion(Array.isArray(imagen) ? imagen[0] : imagen);
        if (url) return url;
      }
    } catch {
      continue;
    }
  }
  return "";
}

function absoluta(candidata: string, base: string): string {
  if (!candidata) return "";
  try {
    return new URL(candidata, base).toString();
  } catch {
    return "";
  }
}

export function portadaDeHtml(html: string, base: string): { imageUrl: string; excerpt: string } {
  const metas = etiquetas(html, "meta");
  const imagen = contenidoDeMeta(metas, ["og:image", "twitter:image", "twitter:image:src"]) || imagenDeJsonLd(html)
    || etiquetas(html, "img").map((e) => atributo(e, "src")).find(Boolean) || "";
  const descripcion = contenidoDeMeta(metas, ["description", "og:description", "twitter:description"]);
  return {
    imageUrl: absoluta(imagen, base),
    excerpt: descripcion ? stripHtml(descripcion) : stripHtml((bloques(html, "p", 1)[0]?.dentro ?? "").slice(0, 4000)).slice(0, 220),
  };
}
