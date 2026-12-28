import type { PulseNewsItem } from "@/modules/pulse/types";
import { getCached, setCached } from "@/lib/redis";
import { conTraduccion, traducirPendientes } from "@/modules/pulse/lib/traduccion";
import { crearCache, pedirTexto } from "@/modules/pulse/lib/red";
import { fetchArticlePreview } from "@/modules/pulse/lib/article-preview";
import { FUENTES, puntos, temaDe, type Fuente } from "@/modules/pulse/lib/fuentes";
import {
  buildTimestampLabel,
  buildPulsePlaceholderImage,
  parseFeedItems,
  sortNewsItems,
  stripHtml,
  uniqueById,
} from "@/modules/pulse/lib/server-utils";

const CISA_KEV_API = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

/** Cuatro páginas de doce. */
const MAX_NEWS_ITEMS = 48;
const MAX_ITEMS_PER_SOURCE = 4;
const MAX_EXCERPT_CHARS = 220;
const UNKNOWN_PUBLISHED_AT = "2000-01-01T00:00:00.000Z";
/** Lo más nuevo va primero en todos los canales: basta el comienzo (CISA pesa 3 MB y antes se descartaba entero). */
const BYTES_POR_CANAL = 600_000;
/** La ronda espera a cada fuente hasta ESPERA_MS; las lentas (INCIBE tarda hasta 20 s) siguen y entran en la próxima. */
const EN_PARALELO = 14, ESPERA_MS = 6_000, PLAZO_MS = 25_000, VALE_MS = 86_400_000;
/** Una nota más vieja que esto ya no es noticia. En Chile se publica menos seguido. */
const DIAS_VIGENTE = 45, DIAS_VIGENTE_CHILE = 90;

const CATEGORY_TARGETS: Partial<Record<PulseNewsItem["category"], number>> = { ai: 12, security: 13, dev: 11, chile: 7, startup: 5 };

function normalizeIsoDate(candidate?: string | null) {
  if (!candidate) return null;

  const parsed = new Date(candidate);
  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

function extractDateFromUrl(url: string) {
  const match = url.match(/(20\d{2})[/_-](0?[1-9]|1[0-2])[/_-](0?[1-9]|[12]\d|3[01])/);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsed = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString();
}

function resolvePublishedAt(candidate: string | undefined, url: string) {
  const direct = normalizeIsoDate(candidate);
  if (direct) {
    return {
      publishedAt: direct,
      isReliable: true,
    };
  }

  const fromUrl = extractDateFromUrl(url);
  if (fromUrl) {
    return {
      publishedAt: fromUrl,
      isReliable: true,
    };
  }

  return {
    publishedAt: UNKNOWN_PUBLISHED_AT,
    isReliable: false,
  };
}

function getHostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Lo que algunos feeds ponen como resumen no dice nada: Hacker News manda «Comments»,
 * otros repiten el título o dejan «Read more». Mejor sin resumen que con ruido.
 */
const RESUMENES_VACIOS = new Set(["comments", "comment", "read more", "leer más", "link", "article", "n/a"]);

function resumenUtil(valor: string | undefined, titulo: string): string {
  const limpio = (valor ?? "").trim();
  if (limpio.length < 25) return "";
  const plano = limpio.slice(0, 400).toLowerCase().replace(/[.\u2026]+$/, "");
  if (RESUMENES_VACIOS.has(plano)) return "";
  if (plano === titulo.trim().toLowerCase()) return "";
  return limpio;
}

function truncateExcerpt(input?: string | null, maxChars = MAX_EXCERPT_CHARS) {
  if (!input) {
    return undefined;
  }

  const clean = stripHtml(input).replace(/\s+/g, " ").trim();
  if (!clean) {
    return undefined;
  }

  if (clean.length <= maxChars) {
    return clean;
  }

  const cut = clean.slice(0, maxChars + 1);
  const lastSpace = cut.lastIndexOf(" ");
  const safe = (lastSpace > 0 ? cut.slice(0, lastSpace) : cut.slice(0, maxChars)).trim();
  return `${safe}...`;
}

function uniqueByUrl(items: PulseNewsItem[]) {
  const seen = new Set<string>();
  const unique: PulseNewsItem[] = [];

  for (const item of items) {
    const key = (item.url || item.id).toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    unique.push(item);
  }

  return unique;
}

function enforceBalancedSelection(items: PulseNewsItem[], maxItems: number, maxPerSource: number) {
  const selected: PulseNewsItem[] = [];
  const selectedIds = new Set<string>();
  const sourceCounter = new Map<string, number>();
  const categoryCounter = new Map<PulseNewsItem["category"], number>();

  const trySelect = (
    item: PulseNewsItem,
    options: {
      requireCategoryTarget: boolean;
      enforceSourceLimit: boolean;
    }
  ) => {
    if (selectedIds.has(item.id)) {
      return false;
    }

    const sourceCount = sourceCounter.get(item.source) ?? 0;
    if (options.enforceSourceLimit && sourceCount >= maxPerSource) {
      return false;
    }

    if (options.requireCategoryTarget) {
      const target = CATEGORY_TARGETS[item.category] ?? 0;
      const current = categoryCounter.get(item.category) ?? 0;

      if (target <= 0 || current >= target) {
        return false;
      }
    }

    selected.push(item);
    selectedIds.add(item.id);
    sourceCounter.set(item.source, sourceCount + 1);
    categoryCounter.set(item.category, (categoryCounter.get(item.category) ?? 0) + 1);
    return true;
  };

  for (const item of items) {
    if (selected.length >= maxItems) {
      return selected.slice(0, maxItems);
    }

    trySelect(item, { requireCategoryTarget: true, enforceSourceLimit: true });
  }

  for (const item of items) {
    if (selected.length >= maxItems) {
      return selected.slice(0, maxItems);
    }

    trySelect(item, { requireCategoryTarget: false, enforceSourceLimit: true });
  }

  for (const item of items) {
    if (selected.length >= maxItems) {
      break;
    }

    trySelect(item, { requireCategoryTarget: false, enforceSourceLimit: false });
  }

  return selected;
}

function fetchText(url: string) {
  return pedirTexto(url, {
    plazo: PLAZO_MS,
    maxBytes: BYTES_POR_CANAL,
    truncar: true,
    // La dirección es fija, pero una fuente tomada por otro podría redirigir hacia adentro: se comprueba cada salto.
    comprobarDestino: true,
    cabeceras: { Accept: "application/rss+xml, application/xml, text/xml, text/html" },
  });
}

interface EntradaKev { cveID?: string; vendorProject?: string; product?: string; vulnerabilityName?: string; shortDescription?: string; dateAdded?: string; dueDate?: string; knownRansomwareCampaignUse?: string }

async function fetchCisaKevItems() {
  // El catálogo pasó de los 2 MB en diciembre de 2026 y se descartaba entero. Las fallas nuevas van al comienzo: bastan
  // los primeros objetos (planos, sin llaves adentro), leídos de a uno.
  const texto = await pedirTexto(CISA_KEV_API, { plazo: 8000, maxBytes: 40_000, truncar: true, comprobarDestino: true });
  const entradas = (texto.slice(texto.indexOf("[")).match(/\{[^{}]*\}/g) ?? []).slice(0, 6).flatMap((t) => { try { return [JSON.parse(t) as EntradaKev]; } catch { return []; } });
  if (!entradas.length) throw new Error("respondió sin fallas");

  return entradas.map((entry, index) => {
    const cveId = entry.cveID || `KEV-${index + 1}`;
    const publication = resolvePublishedAt(entry.dateAdded, `https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=${encodeURIComponent(cveId)}`);
    const { vendorProject: marca = "", product: producto = "" } = entry;
    const vendorLabel = (producto.toLowerCase().startsWith(marca.toLowerCase()) ? producto : `${marca} ${producto}`).trim();
    const plazo = entry.dueDate && normalizeIsoDate(`${entry.dueDate}T12:00:00Z`);
    // Se arma en castellano con los datos del catálogo: no hay nada que traducir.
    const titulo = `${cveId}${vendorLabel ? `: falla en uso en ${vendorLabel}` : ""}`;
    const ransomware = (entry.knownRansomwareCampaignUse || "").toLowerCase() === "known";

    return {
      id: `cisa-kev-${cveId}`,
      title: titulo,
      tituloEs: titulo,
      resumenEs: `CISA confirmó que esta falla ya se usa en ataques${ransomware ? ", entre ellos de ransomware" : ""}.${plazo ? ` Los organismos de Estados Unidos deben corregirla antes del ${new Date(plazo).toLocaleDateString("es-CL", { day: "numeric", month: "long", timeZone: "UTC" })}.` : ""}`,
      url: `https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=${encodeURIComponent(cveId)}`,
      source: "CISA KEV",
      category: "security",
      idioma: "en",
      publishedAt: publication.publishedAt,
      timestampLabel: publication.isReliable ? buildTimestampLabel(publication.publishedAt) : "Fecha no disponible",
      excerpt: truncateExcerpt(entry.shortDescription || entry.vulnerabilityName),
      imageUrl: buildPulsePlaceholderImage("CISA", "security", cveId),
      imageAlt: cveId,
      sourceDomain: "cisa.gov",
      score: ransomware ? 10 : 7,
      metadata: entry.dueDate ? `Mitigar antes de ${entry.dueDate}` : "KEV activo",
    } satisfies PulseNewsItem;
  });
}

/** Quita lo que algunos canales pegan al titular: « - Anthropic» (Google Noticias) y «, (Mon, Dec 21st)» (SANS). */
const limpiarTitular = (t: string, fuente: string) => t.replace(/,?\s*\((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), [A-Z][a-z]{2} \d+(?:st|nd|rd|th)\)$/, "").replace(new RegExp(`\\s+[-|–]\\s+${fuente}$`), "");

async function fetchFeedSource(fuente: Fuente) {
  const xml = await fetchText(fuente.canal);
  const feedItems = parseFeedItems(xml).filter((item) => item.title && item.url).map((item) => ({ ...item, title: limpiarTitular(item.title.slice(0, 400), fuente.nombre) }));
  const selected: PulseNewsItem[] = [];
  anotarRecientes(fuente, feedItems);
  const limite = Date.now() - (fuente.tema === "chile" ? DIAS_VIGENTE_CHILE : DIAS_VIGENTE) * 86_400_000;

  for (const item of feedItems) {
    if (selected.length >= (fuente.tope ?? 2)) break;
    if (fuente.solo && !fuente.solo.test(item.title)) continue;
    const publication = resolvePublishedAt(item.publishedAt, item.url);
    const cuando = Date.parse(publication.publishedAt);
    // Ni notas viejas ni las que algunos medios dejan programadas para el futuro.
    if (publication.isReliable && (cuando < limite || cuando > Date.now() + 3_600_000)) continue;
    const category = fuente.mixta ? temaDe(item.title, fuente.tema) : fuente.tema;

    selected.push({
      id: `${fuente.nombre.toLowerCase().replace(/\s+/g, "-")}-${item.url}`,
      title: item.title,
      url: item.url,
      source: fuente.nombre,
      category,
      idioma: fuente.idioma,
      publishedAt: publication.publishedAt,
      timestampLabel: publication.isReliable ? buildTimestampLabel(publication.publishedAt) : "Fecha no disponible",
      excerpt: truncateExcerpt(item.excerpt),
      imageUrl: item.imageUrl || buildPulsePlaceholderImage(fuente.nombre, category, item.title),
      imageAlt: item.title,
      sourceDomain: getHostname(fuente.sitio),
      score: puntos(fuente, item.title),
      metadata: `Origen ${fuente.nombre}`,
    } satisfies PulseNewsItem);
  }

  // Un canal que responde pero no trae nada está tan caído como uno que no responde.
  if (!feedItems.length) throw new Error("respondió sin notas");
  return selected;
}

/** `desde`: cuándo empezó a responder así (bien o mal). */
export interface SaludFuente { nombre: string; bien: boolean; motivo?: string; desde: Date }
// En globalThis: el blog, la API y el panel son paquetes distintos y cada uno tendría su propia copia del módulo.
const salud = ((globalThis as { __saludFuentes?: Map<string, SaludFuente> }).__saludFuentes ??= new Map<string, SaludFuente>());
/** Cómo responde cada fuente. Vacío si todavía no se han leído desde que partió el sitio. */
export const saludFuentes = () => [...salud.values()];
function anotar(nombre: string, error?: unknown) {
  const bien = error === undefined, antes = salud.get(nombre);
  salud.set(nombre, { nombre, bien, desde: antes?.bien === bien ? antes.desde : new Date(), ...(bien ? {} : { motivo: (error instanceof Error ? error.message : "no respondió").slice(0, 120) }) });
}

/** Lo último de cada fuente, más allá de lo que entra a la tanda: la ficha de una nota lo ofrece al final. */
export interface Reciente { titulo: string; url: string; fecha?: string; idioma: "es" | "en" }
const recientes = ((globalThis as { __recientesFuentes?: Map<string, Reciente[]> }).__recientesFuentes ??= new Map<string, Reciente[]>());
export const recientesDe = (fuente: string): Reciente[] => recientes.get(fuente) ?? [];
function anotarRecientes(fuente: Fuente, notas: { title: string; url: string; publishedAt?: string }[]) {
  const lista = notas.filter((n) => /^https?:\/\//i.test(n.url) && (!fuente.solo || fuente.solo.test(n.title))).slice(0, 12).flatMap((n): Reciente[] => {
    const p = resolvePublishedAt(n.publishedAt, n.url);
    if (p.isReliable && Date.parse(p.publishedAt) > Date.now() + 3_600_000) return [];
    return [{ titulo: n.title.slice(0, 220), url: n.url, idioma: fuente.idioma, ...(p.isReliable ? { fecha: p.publishedAt } : {}) }];
  });
  if (lista.length) recientes.set(fuente.nombre, lista.slice(0, 8));
}

/** Lo último que entregó cada fuente: si hoy falla o demora, se usa lo de antes (hasta un día) en vez de perderla. */
const ultimas = new Map<string, { items: PulseNewsItem[]; momento: number }>();
const enCamino = new Set<string>();

async function leerFuente(f: Fuente): Promise<PulseNewsItem[]> {
  if (!enCamino.has(f.nombre)) {
    enCamino.add(f.nombre);
    const lectura = fetchFeedSource(f)
      .then((items) => { ultimas.set(f.nombre, { items, momento: Date.now() }); anotar(f.nombre); }, (e) => { anotar(f.nombre, e); })
      .finally(() => enCamino.delete(f.nombre));
    let reloj: NodeJS.Timeout | undefined;
    await Promise.race([lectura, new Promise((r) => { reloj = setTimeout(r, ESPERA_MS); })]);
    clearTimeout(reloj);
  }
  const u = ultimas.get(f.nombre);
  return u && Date.now() - u.momento < VALE_MS ? u.items : [];
}

async function fetchFeedCollection(fuentes: Fuente[]) {
  const pendientes = [...fuentes], items: PulseNewsItem[] = [];
  await Promise.all(Array.from({ length: EN_PARALELO }, async () => {
    for (let f = pendientes.shift(); f; f = pendientes.shift()) items.push(...await leerFuente(f));
  }));
  return items;
}

/** Tope de portadas que se descargan por tanda: cada una es una petición a otro sitio. */
const PORTADAS_MAX = 24;

async function enrichNewsItems(items: PulseNewsItem[]) {
  let portadas = 0;
  const settled = await Promise.allSettled(
    items.map(async (item, index) => {
      const yaCompleto = Boolean(item.excerpt && item.imageUrl && item.sourceDomain);
      if ((index > 8 && yaCompleto) || (!yaCompleto && portadas >= PORTADAS_MAX)) {
        return {
          ...item,
          excerpt: truncateExcerpt(resumenUtil(item.excerpt, item.title)) || undefined,
          imageUrl: item.imageUrl || buildPulsePlaceholderImage(item.source, item.category, item.title),
          imageAlt: item.imageAlt || item.title,
        } satisfies PulseNewsItem;
      }
      portadas++;
      const preview = await fetchArticlePreview(item.url);
      const mergedExcerpt = truncateExcerpt(resumenUtil(item.excerpt, item.title) || resumenUtil(preview.excerpt, item.title)) || undefined;

      return {
        ...item,
        excerpt: mergedExcerpt,
        imageUrl: item.imageUrl || preview.imageUrl || buildPulsePlaceholderImage(item.source, item.category, item.title),
        imageAlt: item.imageAlt || item.title,
        sourceDomain: item.sourceDomain || preview.sourceDomain || "",
      } satisfies PulseNewsItem;
    })
  );

  return settled.map((result, index) => {
    const original = items[index];
    if (result.status === "fulfilled") {
      return result.value;
    }

    return {
      ...original,
      // Sin resumen antes que uno inventado: la ficha lo presenta como «tomado del propio medio».
      excerpt: truncateExcerpt(resumenUtil(original.excerpt, original.title)) || undefined,
      imageUrl: original.imageUrl || buildPulsePlaceholderImage(original.source, original.category, original.title),
      imageAlt: original.imageAlt || original.title,
      sourceDomain: original.sourceDomain || "",
    } satisfies PulseNewsItem;
  });
}

export async function getPulseNews() {
  const settled = await Promise.allSettled([
    fetchFeedCollection(FUENTES),
    fetchCisaKevItems().then((x) => { anotar("CISA KEV"); return x; }, (e) => { anotar("CISA KEV", e); throw e; }),
  ]);

  const items: PulseNewsItem[] = [];

  for (const result of settled) {
    if (result.status === "fulfilled") {
      items.push(...result.value);
    }
  }

  const normalized = uniqueByUrl(sortNewsItems(uniqueById(items))).slice(0, 90);
  const enriched = await enrichNewsItems(normalized);
  const ranked = uniqueByUrl(sortNewsItems(uniqueById(enriched)));

  return enforceBalancedSelection(ranked, MAX_NEWS_ITEMS, MAX_ITEMS_PER_SOURCE);
}

/** Cuánto sirve una tanda vieja mientras llega la nueva. Con un día, bastaba uno sin visitas para que el siguiente esperara 7 s. */
const GUARDAR_S = 7 * 86_400;
const cacheNoticias = crearCache<PulseNewsItem[]>("news", 20 * 60_000, GUARDAR_S * 1000);

const RESPALDO = "pulse:news:v2";

/** Por debajo de esto, la tanda está claramente coja: media docena de fuentes caídas. */
const MINIMO_RAZONABLE = 8;

/** Lo recién traído queda guardado para que un reinicio no parta de cero, y se traduce por detrás; también si nadie lo esperó. */
function guardar(notas: PulseNewsItem[]) {
  void setCached(RESPALDO, notas, GUARDAR_S).catch(() => undefined);
  void traducirPendientes(notas).catch(() => undefined);
  return notas;
}

async function traer() {
  const frescas = await getPulseNews();
  const previas = cacheNoticias.verGuardado()?.valor ?? [];
  const coja = frescas.length < MINIMO_RAZONABLE || frescas.length < previas.length * 0.6;
  if (previas.length > frescas.length && coja) {
    const mezcla = uniqueByUrl(sortNewsItems(uniqueById([...frescas, ...previas])));
    return enforceBalancedSelection(mezcla, MAX_NEWS_ITEMS, MAX_ITEMS_PER_SOURCE);
  }
  return frescas;
}

/**
 * Noticias con memoria del proceso: la página y la API comparten la misma tanda, así
 * que pintar el blog en el servidor no dispara una segunda ronda de feeds.
 *
 * Además, una tanda pobre no pisa a una buena. `Promise.allSettled` no falla porque se
 * caigan la mitad de las fuentes: devuelve lo poco que llegó, y eso se guardaba tal cual
 * en la caché, dejando el blog con dos noticias hasta la siguiente ronda. Ahora, cuando
 * la nueva llega muy por debajo de la anterior, se mezclan: lo reciente manda y lo de
 * antes rellena, con el mismo reparto por fuente y por tema que el resto del blog.
 */
export async function getPulseNewsCached(forzar = false) {
  // Recién encendido: se sirve la última tanda guardada y las fuentes se piden por detrás (antes, la primera visita esperaba).
  if (!cacheNoticias.verGuardado() && !forzar) {
    const previa = await getCached<PulseNewsItem[]>(RESPALDO).catch(() => null);
    if (previa?.length) cacheNoticias.sembrar(previa);
  }
  const leido = await cacheNoticias.leer(async () => guardar(await traer()), forzar);
  return { ...leido, valor: await conTraduccion(conEtiquetaAlDia(leido.valor)) };
}

/**
 * «Publicado hace 5 min» se escribía al traer la tanda y viajaba congelado en la caché: veinte minutos después (o un día,
 * si las fuentes fallaban y se servía lo guardado) seguía diciendo «5 min», y las notas viejas mezcladas en una tanda
 * coja arrastraban la etiqueta de cuando llegaron. Se recalcula al servir; las sin fecha conocida se quedan como están.
 */
function conEtiquetaAlDia(items: PulseNewsItem[]): PulseNewsItem[] {
  return items.map((n) => (n.publishedAt === UNKNOWN_PUBLISHED_AT ? n : { ...n, timestampLabel: buildTimestampLabel(n.publishedAt) }));
}
