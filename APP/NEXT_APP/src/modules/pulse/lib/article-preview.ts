import { pedirTexto } from "@/modules/pulse/lib/red";
import { portadaDeHtml } from "@/modules/pulse/lib/portada-html";

/**
 * Lee la portada de un artículo enlazado desde un feed para sacarle imagen y entradilla.
 *
 * La URL viene de terceros, así que sale por `pedirTexto` con destino comprobado (nada
 * de direcciones privadas ni de la red interna), plazo máximo y tope de tamaño: antes
 * bastaba un enlace preparado en un RSS para que el servidor pidiera cualquier cosa.
 */
export async function fetchArticlePreview(url: string) {
  if (!/^https?:\/\//i.test(url)) {
    return { imageUrl: "", excerpt: "", sourceDomain: "" };
  }

  try {
    const html = await pedirTexto(url, {
      // La imagen y la entradilla están en <head>: con los primeros 64 KB basta.
      maxBytes: 64 * 1024,
      truncar: true,
      plazo: 4000,
      comprobarDestino: true,
      tipos: ["html", "xml"],
      cabeceras: { Accept: "text/html,application/xhtml+xml" },
    });
    const sourceDomain = new URL(url).hostname.replace(/^www\./, "");

    return {
      ...portadaDeHtml(html, url),
      sourceDomain,
    };
  } catch {
    try {
      return {
        imageUrl: "",
        excerpt: "",
        sourceDomain: new URL(url).hostname.replace(/^www\./, ""),
      };
    } catch {
      return { imageUrl: "", excerpt: "", sourceDomain: "" };
    }
  }
}
