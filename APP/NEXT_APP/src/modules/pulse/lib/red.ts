/**
 * Peticiones a terceros del Pulse, con las tres reglas que faltaban: plazo máximo,
 * tamaño máximo y destino comprobado.
 *
 * Todo lo que hay aquí sale del servidor hacia servicios que no controlamos (feeds,
 * APIs públicas, páginas de noticias enlazadas desde un RSS). Sin plazo, una sola
 * respuesta lenta bloquea la página entera; sin tope de tamaño, una respuesta enorme
 * agota la memoria; y sin comprobar el destino, una URL venida de un feed puede
 * apuntar a la red interna del propio servidor.
 */

import { destinoPublico, fetchPublico, ipPropia } from "@/lib/red-publica";

const AGENTE = "nicoholas-digital-pulse";
/** Tope por respuesta: los feeds más gordos rondan los 300 KB. */
const MAX_BYTES = 2_000_000;

export class ErrorDeRed extends Error {
  constructor(public readonly url: string, mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeRed";
  }
}

const PUERTOS = ["", "80", "443", "8080", "8443"];

/** Deja pasar solo http(s) hacia una dirección pública (ver red-publica.ts). */
export async function destinoPermitido(url: string): Promise<boolean> {
  try {
    const u = new URL(url);
    return PUERTOS.includes(u.port) && (await destinoPublico(u));
  } catch {
    return false;
  }
}

// Sin la caché de fetch de Next: copia la respuesta entera en memoria y en disco (.next/cache/fetch-cache, sin poda)
// saltándose el tope de tamaño de abajo. Cada servicio ya guarda lo suyo con crearCache.
interface Opciones {
  /** Bytes que se leen como máximo; con `truncar`, lo que sobra se descarta en vez de fallar. */
  maxBytes?: number;
  truncar?: boolean;
  /** Plazo máximo en milisegundos. */
  plazo?: number;
  cabeceras?: Record<string, string>;
  /** Comprueba el destino antes de salir (para URLs que vienen de terceros). */
  comprobarDestino?: boolean;
  /** Tipos de contenido aceptados; si no encaja, se descarta la respuesta. */
  tipos?: string[];
}

/** Saltos de redirección que se siguen; más que esto es un bucle o una trampa. */
const MAX_SALTOS = 3;

async function pedir(url: string, { plazo = 6000, cabeceras, comprobarDestino, tipos, maxBytes = MAX_BYTES, truncar }: Opciones) {
  let destino = url;
  let respuesta: Response;
  const vencimiento = AbortSignal.timeout(plazo);

  // Las redirecciones se siguen a mano: comprobar solo la primera URL no sirve de nada
  // si el sitio responde 302 hacia una dirección interna, que es la forma habitual de
  // esquivar este filtro.
  for (let salto = 0; ; salto++) {
    const headers = { "User-Agent": AGENTE, ...cabeceras };
    if (comprobarDestino && !PUERTOS.includes(new URL(destino).port)) throw new ErrorDeRed(destino, "destino no permitido");
    try {
      if (comprobarDestino) await ipPropia();
      // La URL de un tercero va por fetchPublico: comprueba la misma dirección a la que se conecta.
      respuesta = comprobarDestino
        ? await fetchPublico(destino, { headers, signal: vencimiento })
        : await fetch(destino, { headers, signal: vencimiento, cache: "no-store" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "IP_NO_PUBLICA") throw new ErrorDeRed(destino, "destino no permitido");
      throw new ErrorDeRed(destino, error instanceof Error && error.name === "TimeoutError" ? `sin respuesta en ${plazo} ms` : "no se pudo conectar");
    }
    if (!comprobarDestino || respuesta.status < 300 || respuesta.status >= 400) break;
    const siguiente = respuesta.headers.get("location");
    if (!siguiente) throw new ErrorDeRed(destino, "redirección sin destino");
    if (salto + 1 >= MAX_SALTOS) throw new ErrorDeRed(destino, "demasiadas redirecciones");
    destino = new URL(siguiente, destino).toString();
  }

  if (!respuesta.ok) throw new ErrorDeRed(destino, `respuesta ${respuesta.status}`);
  if (tipos) {
    const tipo = (respuesta.headers.get("content-type") ?? "").toLowerCase();
    if (!tipos.some((t) => tipo.includes(t))) throw new ErrorDeRed(destino, `tipo inesperado: ${tipo || "sin tipo"}`);
  }
  const declarado = Number(respuesta.headers.get("content-length") ?? 0);
  if (declarado > maxBytes && !truncar) throw new ErrorDeRed(destino, "respuesta demasiado grande");
  return respuesta;
}

/** Lee como mucho `maxBytes`, aunque el servidor no declare el tamaño. */
async function leerAcotado(respuesta: Response, url: string, maxBytes = MAX_BYTES, truncar = false): Promise<string> {
  const cuerpo = respuesta.body;
  if (!cuerpo) return "";
  const lector = cuerpo.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (total + value.byteLength > maxBytes) {
        await lector.cancel();
        if (!truncar) throw new ErrorDeRed(url, "respuesta demasiado grande");
        trozos.push(value.subarray(0, maxBytes - total));
        break;
      }
      total += value.byteLength;
      trozos.push(value);
    }
  } finally {
    lector.releaseLock();
  }
  return new TextDecoder("utf-8").decode(await new Blob(trozos as BlobPart[]).arrayBuffer());
}

export async function pedirJson<T>(url: string, opciones: Opciones = {}): Promise<T> {
  const respuesta = await pedir(url, { tipos: ["json"], ...opciones, cabeceras: { Accept: "application/json", ...opciones.cabeceras } });
  const texto = await leerAcotado(respuesta, url, opciones.maxBytes);
  try {
    return JSON.parse(texto) as T;
  } catch {
    throw new ErrorDeRed(url, "JSON ilegible");
  }
}

export async function pedirTexto(url: string, opciones: Opciones = {}): Promise<string> {
  const respuesta = await pedir(url, opciones);
  return leerAcotado(respuesta, url, opciones.maxBytes, opciones.truncar);
}

interface Guardado<T> {
  valor: T;
  momento: number;
}

/**
 * Memoria del proceso con respaldo: sirve lo fresco, y si la fuente falla devuelve lo
 * último bueno mientras no esté rancio del todo. Evita que un 429 de la fuente deje la
 * sección en blanco.
 */
export function crearCache<T>(
  nombre: string,
  frescoMs: number,
  rancioMs: number,
  /**
   * Servir lo caducado al momento y refrescar por detrás. Es lo que se quiere casi
   * siempre —nadie espera por unas noticias que ya están—, pero no en un dato que se
   * presenta como «en vivo»: ahí conviene esperar los milisegundos que cuesta traerlo
   * fresco en lugar de enseñar algo de hace un ciclo.
   */
  { servirRancio = true }: { servirRancio?: boolean } = {},
) {
  let guardado: Guardado<T> | null = null;
  /** Una sola recarga a la vez: diez visitas juntas comparten el mismo trabajo. */
  let enCurso: Promise<T> | null = null;
  return {
    nombre,
    async leer(cargar: () => Promise<T>, forzar = false): Promise<{ valor: T; cacheado: boolean; rancio: boolean }> {
      const ahora = Date.now();
      if (guardado && !forzar && ahora - guardado.momento < frescoMs) {
        return { valor: guardado.valor, cacheado: true, rancio: false };
      }
      /**
       * Caducado pero aún servible: se devuelve al momento y la recarga se hace por
       * detrás. Antes, quien llegaba justo al caducar la tanda esperaba a que
       * respondieran todas las fuentes —hasta siete segundos en el blog— para ver algo
       * que ya estaba guardado. Solo se espera de verdad la primera vez, cuando no hay
       * nada que enseñar.
       */
      if (servirRancio && guardado && !forzar && ahora - guardado.momento < rancioMs) {
        if (!enCurso) {
          enCurso = cargar()
            .then((valor) => {
              guardado = { valor, momento: Date.now() };
              return valor;
            })
            .finally(() => {
              enCurso = null;
            });
          enCurso.catch(() => undefined);
        }
        return { valor: guardado.valor, cacheado: true, rancio: true };
      }
      if (!enCurso) {
        enCurso = cargar()
          .then((valor) => {
            guardado = { valor, momento: Date.now() };
            return valor;
          })
          .finally(() => {
            enCurso = null;
          });
      }
      try {
        return { valor: await enCurso, cacheado: false, rancio: false };
      } catch (error) {
        if (guardado && Date.now() - guardado.momento < rancioMs) {
          return { valor: guardado.valor, cacheado: true, rancio: true };
        }
        throw error;
      }
    },
    /** Parte con algo de antes, ya caducado: se sirve al momento y se refresca por detrás. */
    sembrar(valor: T) {
      guardado ??= { valor, momento: Date.now() - frescoMs };
    },
    /** Lo guardado ahora mismo, sin pedir nada. */
    verGuardado(): Guardado<T> | null {
      return guardado;
    },
  };
}
