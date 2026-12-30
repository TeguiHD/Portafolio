/**
 * El estudio de cada producto, para /como-se-hizo. Las cifras se calculan de los mismos datos que publica cada página
 * (la edición del índice, el catálogo de herramientas, las mediciones de los servicios): si cambian, cambian aquí.
 * Las afirmaciones salen de los diseños de docs/superpowers/specs/ y de las pruebas que se nombran.
 */
import type { Fuente } from "./como-se-hizo";
import { CATEGORIAS, EDICION, RUTA, sitiosDe } from "./indice/datos";
import { MEDICION, SERVICIOS } from "./servicios";
import { DEFAULT_TOOL_REGISTRY } from "./tool-registry";
import { TOOL_COUNT } from "./tool-count";

export interface Producto {
    id: string;
    nombre: string;
    href: string;
    /** El texto del enlace a la página del producto. */
    ir: string;
    /** Lo que se lee sin abrir la ficha. */
    para: string;
    reviso: string;
    funciona: string;
    comprueba: string;
    fuentes: Fuente[];
    /** Dónde sigue el estudio completo, si lo hay (la metodología del índice). */
    mas?: { texto: string; href: string };
}

const grupos = CATEGORIAS.filter((c) => sitiosDe(c.id).length).length;
const instituciones = EDICION.sitios.length;
const enNavegador = DEFAULT_TOOL_REGISTRY.filter((t) => !t.donde).length;
const catalogo = SERVICIOS.find((s) => s.slug === "herramientas-web")?.caso.medidas.find((m) => m.pagina === "Catálogo de herramientas" && m.dispositivo === "celular");
const numero = (n: number) => n.toLocaleString("es-CL");

export const PRODUCTOS: Producto[] = [
    {
        id: "indice",
        nombre: "Índice de la Web Chilena",
        href: RUTA,
        ir: "Ver el índice",
        para: "Cómo están los sitios de las instituciones públicas y las universidades de Chile, con nota, ficha y datos abiertos.",
        reviso: `${numero(instituciones)} instituciones de ${grupos} grupos. Quedaron fuera las que no tenían un sitio que se pudiera atribuir con seguridad, cada una con su motivo en la metodología. La lista salió de Wikidata y de los directorios oficiales, y cada dirección se comprobó abriéndola.`,
        funciona: `Cada portada se mide con ${EDICION.lighthouse ? `Lighthouse ${EDICION.lighthouse}` : "Lighthouse"} como celular y con revisiones propias de buscadores, IA, seguridad, correo, privacidad y directorios. Si Lighthouse pudo medir, la nota es el promedio de las dimensiones.`,
        comprueba: "Las pruebas recalculan las notas con casos conocidos: un robots.txt que bloquea, un certificado por vencer, una portada que no se deja leer.",
        fuentes: [],
        mas: { texto: "Cómo se midió, con todas sus fuentes", href: `${RUTA}/metodologia` },
    },
    {
        id: "herramientas",
        nombre: "Herramientas",
        href: "/herramientas",
        ir: "Ver las herramientas",
        para: `Tareas comunes sin registrarse. ${enNavegador} de las ${TOOL_COUNT} corren enteras en tu navegador: lo que subes no sale de tu equipo.`,
        reviso: "QRCode Monkey, TQRCG, remove.bg, TinyPNG, Bitwarden, 1Password y JSON Formatter. Para el orden de la página, Smallpdf, iLovePDF e it-tools.",
        funciona: "Una cabecera igual en todas, con qué hace y dónde se procesa. Donde se puede, un resultado de ejemplo antes de tocar nada.",
        comprueba: "Una prueba las abre todas y falla si aparece un emoji de adorno o un botón con degradado.",
        fuentes: [],
    },
    {
        id: "servicios",
        nombre: "Servicios",
        href: "/servicios",
        ir: "Ver los servicios",
        para: "Responder en el primer párrafo quién hace sistemas internos, IA, tiendas en línea o herramientas a medida en Chile.",
        reviso: "Cómo leen las IA un sitio: sus rastreadores no ejecutan JavaScript (Vercel) y, al leer en vivo, toman el texto visible y no los metadatos (searchVIU).",
        funciona: `Cada servicio dice qué incluye, cuándo conviene, cuándo no y un caso real, con cifras medidas con ${MEDICION.herramienta} el ${MEDICION.fecha} si el sitio es público. Sin precios ni plazos: se cotiza por escrito.`,
        comprueba: "Las pruebas los abren sin JavaScript y revisan que la respuesta esté en el primer párrafo y que el caso diga su fecha y su fuente.",
        fuentes: [
            { nombre: "The rise of the AI crawler (Vercel)", url: "https://vercel.com/blog/the-rise-of-the-ai-crawler" },
            { nombre: "Schema markup and AI put to the test (searchVIU)", url: "https://www.searchviu.com/en/schema-markup-and-ai-in-2025-what-chatgpt-claude-perplexity-gemini-really-see/" },
        ],
    },
    {
        id: "sitio",
        nombre: "El sitio",
        href: "/",
        ir: "Ir a la portada",
        para: "Que un cliente o un empleador confíe y escriba.",
        reviso: "Una maqueta aprobada antes de construir y la guía de patrones web de Google Chrome: primero lo que ya trae el navegador.",
        funciona: `La portada cuenta su historia con modelos 3D hechos en código. El texto de la primera pantalla nunca parte invisible, porque eso atrasa el LCP que mide Google.${catalogo ? ` El catálogo de herramientas midió ${catalogo.rendimiento} en rendimiento y ${catalogo.accesibilidad} en accesibilidad en celular (${MEDICION.herramienta}, ${MEDICION.fecha}).` : ""}`,
        comprueba: "Las pruebas revisan la barra, el pie, el contraste en los dos temas y la portada a seis anchos de celular, de 240 a 390 px.",
        fuentes: [],
        mas: { texto: "La esquina 3D, por dentro", href: "/3d" },
    },
];
