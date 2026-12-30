import { CASOS_IA } from "@/lib/ia";
import { LINEAS } from "@/lib/investigacion";
import { JUEGOS } from "@/lib/juegos";
import { familiaDe, type Familia } from "@/modules/medidas/reglas";
import { NOMBRES } from "@/modules/viaje/paradas";

/** Cómo se llama en el panel cada cosa que se mide. */
const paises = new Intl.DisplayNames("es-CL", { type: "region" });
export const nombrePais = (c: string | null): string => { try { return c ? paises.of(c) ?? c : "Sin país"; } catch { return c ?? "Sin país"; } };

const PAGINAS: Record<string, string> = {
    "/": "Portada", "/herramientas": "Todas las herramientas", "/juegos": "La plaza de juegos", "/blog": "Blog", "/ia": "IA en el navegador", "/investigacion": "Investigación", "/servicios": "Servicios", "/sobre-mi": "Sobre mí",
    "/contacto": "Contacto", "/privacidad": "Privacidad", "/terminos": "Términos", "/escritorio": "Modo escritorio", "/indice-web-chilena": "Índice de la Web Chilena", "/manual/comida": "Manual: la comida", "/manual/frases": "Manual: frases en otro idioma", "/mapa": "Mapa en vivo", "/planeta": "¿Cuánto cambió tu lugar?", "/eclipse": "Eclipse del 6 de febrero", "/emergencia": "Emergencia", "/emergencia/kit": "Kit de emergencia", "/manual": "Manual sin internet", "/3d": "Modelos 3D", "/como-se-hizo": "Cómo se hizo", "/ar": "Realidad aumentada", "/laboratorio": "Laboratorio",
};
const conMayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const legible = (slug: string) => { let t = slug; try { t = decodeURIComponent(slug); } catch { /* la dirección venía mal escrita */ } return conMayuscula(t.replace(/[-/]+/g, " ")); };
export function nombreRuta(ruta: string, herramientas?: ReadonlyMap<string, string>): string {
    if (PAGINAS[ruta]) return PAGINAS[ruta];
    const { familia, slug } = familiaDe(ruta);
    return (familia === "juego" ? JUEGOS.find((j) => j.slug === slug)?.nombre : familia === "ia" ? CASOS_IA.find((c) => c.slug === slug)?.nombre : familia === "investigacion" ? LINEAS.find((l) => l.ruta === ruta)?.nombre : familia === "herramienta" ? herramientas?.get(slug) : undefined) ?? legible(slug || ruta);
}
export const FAMILIAS: { clave: Exclude<Familia, "portada" | "otra">; nombre: string; verbo: string }[] = [
    { clave: "herramienta", nombre: "Herramientas", verbo: "la usaron" }, { clave: "juego", nombre: "Juegos", verbo: "jugaron" }, { clave: "ia", nombre: "IA en el navegador", verbo: "lo usaron" },
    { clave: "investigacion", nombre: "Investigación", verbo: "hicieron la prueba" }, { clave: "blog", nombre: "Blog", verbo: "" },
];

/** Las secciones de la portada, en el orden en que aparecen al bajar. */
export const SECCIONES: [id: string, nombre: string][] = [
    ["inicio", "Inicio"], ["historia", "La historia 3D"], ["proyectos", "Proyectos"], ["herramientas", "Herramientas"], ["indice", "Índice de la Web Chilena"], ["blog", "Blog"], ["juegos", "Juegos"], ["contacto", "Contacto"], ["rincones", "Rincones"], ["firma", "Firma"],
];
/** «floreria:cortina» → «Florería: cortina». */
/** Los nombres de las piezas son identificadores del código, sin tildes. */
const TILDES: Record<string, string> = { alegria: "alegría", almacen: "almacén", boton: "botón", buzon: "buzón", cajon: "cajón", catalogo: "catálogo", citofono: "citófono", ferreteria: "ferretería", floreria: "florería", generacion: "generación", imagenes: "imágenes", lampara: "lámpara", porton: "portón", tacataca: "taca-taca", telefono: "teléfono", volantin: "volantín" };
const conTildes = (t: string) => t.replace(/[a-z]+/g, (p) => TILDES[p] ?? p);
const LUGARES: Record<string, string> = { historia: "La historia", puerta: "La puerta de Contacto", esquina: "La esquina" };
export function nombrePieza(o: string): string {
    const [lugar = "", ...resto] = o.split(":"), pieza = conTildes(resto.join(" ").replace(/-/g, " "));
    return `${LUGARES[lugar] ?? conMayuscula(conTildes(lugar.replace(/-/g, " ")))}: ${pieza === "girar" ? "la giraron" : pieza}`;
}
/** Los botones de la historia de la portada. */
export function nombreHistoria(o: string): string {
    // Las visitas viejas quedaron guardadas con guion («elige-lirios»).
    const [que, v = ""] = o.split(/[:-](.*)/s);
    return que === "escena" ? `Saltó a «${NOMBRES[Number(v) - 1] ?? v}»` : que === "elige" ? `Cambió el ramo a ${v}` : que === "pide" ? `Pidió ${v}` : o;
}
const EN_CONTACTO: Record<string, string> = { abre: "Abrir el formulario de contacto", escribe: "Escribir en el formulario", envia: "Enviar un mensaje", "copia-correo": "Copiar el correo" };
/** Una cosa que se hace en el sitio, dicha entera: para la lista de lo que más se hace. */
export function nombreAccion(tipo: string, o: string, herramientas?: ReadonlyMap<string, string>): string {
    if (tipo === "juego") return `Jugar ${nombreRuta(`/juegos/${o}`)}`;
    if (tipo === "uso") return `Usar ${nombreRuta(`/${o.replace(":", "/")}`, herramientas)}`;
    if (tipo === "contacto") return EN_CONTACTO[o] ?? o;
    return tipo === "historia" ? `La historia: ${nombreHistoria(o).toLowerCase()}` : nombrePieza(o);
}
export const EQUIPOS: Record<string, string> = { celular: "Celular", tableta: "Tableta", computador: "Computador", tele: "Televisor" };

/** «1 min 20 s». */
export function rato(s: number | null | undefined): string {
    if (s === null || s === undefined) return "sin dato";
    const n = Math.round(s), m = Math.floor(n / 60);
    return n < 60 ? `${n} s` : m < 60 ? `${m} min${n % 60 ? ` ${n % 60} s` : ""}` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
