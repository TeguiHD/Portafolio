import { atributo, bloques, etiquetas, sinEtiquetas } from "@/lib/html-ajeno";
import type {
  PulseContextData,
  PulseNewsItem,
} from "@/modules/pulse/types";

export const PULSE_GITHUB_USERNAME = "TeguiHD";

export function buildTimestampLabel(dateIso: string) {
  const value = new Date(dateIso).getTime();

  if (!Number.isFinite(value)) {
    return "Sin fecha";
  }

  const diffMs = Date.now() - value;
  const diffMinutes = Math.max(1, Math.floor(diffMs / 60000));

  if (diffMinutes < 60) {
    return `Publicado hace ${diffMinutes} min`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `Publicado hace ${diffHours} h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return `Publicado hace ${diffDays} d`;
}

/** Las entidades con nombre que de verdad aparecen en los feeds que leemos. */
const ENTIDADES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'",
  nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", shy: "",
  hellip: "…", mdash: "—", ndash: "–", minus: "−", bull: "•", middot: "·", deg: "°",
  laquo: "«", raquo: "»", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ",
  euro: "€", pound: "£", copy: "©", reg: "®", trade: "™",
};

/**
 * Deja el texto del feed legible.
 *
 * Dos vueltas a propósito: muchos feeds mandan el resumen codificado dos veces y, al
 * traducir `&amp;` primero, lo que quedaba era un `&nbsp;` literal en mitad del titular.
 * Con una sola pasada por entidad y dos vueltas, `&amp;nbsp;` acaba siendo un espacio.
 */
export function decodeHtmlEntities(input: string) {
  let texto = input.replaceAll("<![CDATA[", "").replaceAll("]]>", "");
  for (let vuelta = 0; vuelta < 2 && /&(#x?[0-9a-fA-F]+|\w+);/.test(texto); vuelta++) {
    texto = texto.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (todo, cuerpo: string) => {
      if (cuerpo[0] !== "#") return ENTIDADES[cuerpo] ?? todo;
      const hex = cuerpo[1] === "x" || cuerpo[1] === "X";
      const n = parseInt(hex ? cuerpo.slice(2) : cuerpo.slice(1), hex ? 16 : 10);
      // Fuera del rango válido o en el de sustitutos, `fromCodePoint` lanza.
      if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) return todo;
      return String.fromCodePoint(n);
    });
  }
  return texto;
}

export function stripHtml(input: string) {
  return sinEtiquetas(decodeHtmlEntities(input))
    .replace(/\s+/g, " ")
    .trim();
}

const primeraImagen = (html: string) => atributo(etiquetas(html, "img").find((e) => atributo(e, "src")) ?? "", "src")?.trim() ?? "";
const dentroDe = (entrada: string, tag: string) => bloques(entrada, tag, 1)[0]?.dentro.trim() ?? "";
const atributoDe = (entrada: string, tag: string, nombre: string) => etiquetas(entrada, tag).map((e) => atributo(e, nombre)).find(Boolean)?.trim() ?? "";

export function parseFeedItems(xml: string) {
  const items = bloques(xml, "item");
  if (items.length) {
    return items.map(({ dentro: entry }) => ({
      title: stripHtml(dentroDe(entry, "title")),
      url: stripHtml(dentroDe(entry, "link")),
      publishedAt: stripHtml(dentroDe(entry, "pubDate")),
      excerpt: stripHtml(dentroDe(entry, "description")),
      imageUrl:
        atributoDe(entry, "media:content", "url") ||
        atributoDe(entry, "media:thumbnail", "url") ||
        atributoDe(entry, "enclosure", "url") ||
        primeraImagen(dentroDe(entry, "description")),
    }));
  }

  return bloques(xml, "entry").map(({ dentro: entry }) => ({
    title: stripHtml(dentroDe(entry, "title")),
    url: stripHtml(atributoDe(entry, "link", "href") || dentroDe(entry, "id")),
    publishedAt: stripHtml(dentroDe(entry, "updated") || dentroDe(entry, "published")),
    excerpt: stripHtml(dentroDe(entry, "summary") || dentroDe(entry, "content")),
    imageUrl:
      atributoDe(entry, "media:content", "url") ||
      atributoDe(entry, "media:thumbnail", "url") ||
      primeraImagen(dentroDe(entry, "content")),
  }));
}

export function getWeatherLabel(code: number) {
  const map: Record<number, string> = {
    0: "Cielo despejado",
    1: "Mayormente despejado",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Neblina",
    48: "Escarcha con niebla",
    51: "Llovizna ligera",
    53: "Llovizna moderada",
    55: "Llovizna intensa",
    61: "Lluvia ligera",
    63: "Lluvia moderada",
    65: "Lluvia intensa",
    71: "Nieve ligera",
    73: "Nieve moderada",
    75: "Nieve intensa",
    80: "Chubascos ligeros",
    81: "Chubascos moderados",
    82: "Chubascos intensos",
    95: "Tormenta eléctrica",
  };

  return map[code] ?? "Condición variable";
}

export function buildWeatherMessage(data: PulseContextData) {
  if (data.weatherCode >= 95) {
    return "Condiciones eléctricas activas. Buen momento para hablar de resiliencia y observabilidad.";
  }

  if (data.temperature >= 26) {
    return "Ambiente cálido y ritmo alto. Ideal para revisar mercado y shipping crítico.";
  }

  if (data.temperature <= 9) {
    return "Sesión fría, stack encendido. Buen contexto para foco profundo y hardening.";
  }

  if (!data.isDay) {
    return "Modo nocturno activo. El Command Center queda listo para seguimiento asíncrono.";
  }

  return "Contexto estable. Buen momento para revisar señales de producto, seguridad y mercado.";
}

export function summarizeGitHubEvent(event: {
  type: string;
  repo?: { name?: string };
  payload?: { commits?: Array<unknown>; ref_type?: string; action?: string };
}): string {
  switch (event.type) {
    case "PushEvent":
      return `${event.payload?.commits?.length ?? 0} commit(s) en ${event.repo?.name ?? "repo"}`;
    case "CreateEvent":
      return `Nuevo ${event.payload?.ref_type ?? "recurso"} en ${event.repo?.name ?? "repo"}`;
    case "PullRequestEvent":
      return `Actividad en pull request de ${event.repo?.name ?? "repo"}`;
    case "IssuesEvent":
      return `Issue ${event.payload?.action ?? "actualizado"} en ${event.repo?.name ?? "repo"}`;
    default:
      return `${event.type.replace(/Event$/, "")} en ${event.repo?.name ?? "repo"}`;
  }
}

export function uniqueById<T extends { id: string }>(items: T[]) {
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

export function buildPulsePlaceholderImage(source: string, category: string, title: string) {
  return `/api/pulse/placeholder?source=${encodeURIComponent(source)}&category=${encodeURIComponent(category)}&title=${encodeURIComponent(title.slice(0, 90))}`;
}

export function sortNewsItems(items: PulseNewsItem[]) {
  return [...items].sort((left, right) => {
    const rightScore = (right.score ?? 0) + new Date(right.publishedAt).getTime();
    const leftScore = (left.score ?? 0) + new Date(left.publishedAt).getTime();
    return rightScore - leftScore;
  });
}
