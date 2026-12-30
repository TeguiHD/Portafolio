import { TOOLS_SEO } from "@/lib/seo/tools-content";
import { SITE_URL, SITE_NAME } from "@/lib/seo/metadata";
import { casos } from "@/modules/landing/portada/datos/casos";
import { SERVICIOS } from "@/lib/servicios";
import { enumerar, JUEGOS } from "@/lib/juegos";
import { CASOS_IA } from "@/lib/ia";
import { LINEAS } from "@/lib/investigacion";
import { CON_TIEMPO, URGENTES } from "@/modules/manual/fichas";
import { FRASES, IDIOMAS } from "@/modules/manual/frases/vista";
import { OFICIALES } from "@/modules/manual/oficial";
import { CORREO, RUTA, urlDatos } from "@/lib/indice/datos";
import { textosSeguimiento } from "@/lib/indice/seguimiento";
import { TITULO_INDICE, citaIndice, conjuntoDatosSchema } from "@/lib/indice/textos";

/**
 * /llms.txt — mapa del sitio legible por modelos de lenguaje.
 *
 * Mapa textual complementario. No sustituye sitemap, HTML accesible ni
 * controles de rastreo, y no garantiza su uso por motores de respuesta. Se deriva
 * del mismo registro que alimenta metadata y sitemap, así que no puede quedar
 * desincronizado.
 */
export const dynamic = "force-static";

export function GET() {
    const tools = Object.values(TOOLS_SEO)
        .map((t) => `- [${t.h1}](${SITE_URL}/herramientas/${t.slug}): ${t.description}`)
        .join("\n");

    // Los proyectos salen de los mismos datos de la portada (no se agrega nada que la página no muestre).
    const proyectos = casos
        .map((c) => `- ${c.title} (${c.category}): ${c.description}${c.external ? ` ${c.href}` : c.href.startsWith("/herramientas") ? ` ${SITE_URL}${c.href}` : " Sistema privado."}`)
        .join("\n");

    const conjunto = conjuntoDatosSchema();
    const body = `# ${SITE_NAME}

> Sitio de ${SITE_NAME}, desarrollador full stack en Chile: sistemas internos, IA y tiendas
> a medida para empresas. Publica datos propios sobre la web pública chilena, un registro de lo que ha
> fallado en el sitio y herramientas web gratuitas, en español y sin registro.

## Qué se puede contratar

Desarrollo web a medida, en Chile y a distancia. Cada servicio tiene su página, con su caso real:

${SERVICIOS.map((s) => `- [${s.nombre}](${SITE_URL}/servicios/${s.slug}): ${s.respuesta}`).join("\n")}

Contacto: contacto@devnico.cl o el formulario «Conversemos» en ${SITE_URL}/#contacto.

## Índice de la Web Chilena

${conjunto.description} Datos abiertos (CC BY 4.0), con metodología pública:

- [${TITULO_INDICE}](${SITE_URL}${RUTA}): hallazgos, ranking por tipo de institución y una ficha por sitio.
- [Metodología](${SITE_URL}${RUTA}/metodologia) · [CSV](${SITE_URL}${urlDatos("csv")}) · [JSON](${SITE_URL}${urlDatos("json")})
- [Revisa tu sitio](${SITE_URL}${RUTA}/revisa-tu-sitio): los mismos doce controles sobre cualquier sitio, si pueden mandar correos falsos en su nombre (SPF, DMARC, DKIM, DNSSEC) y qué dominios parecidos ya existen.
- [Un mes después](${SITE_URL}${RUTA}/prensa#ix-correo): ${textosSeguimiento(CORREO, "").explica}
- Cómo citarlo: ${citaIndice()}

## Proyectos

${proyectos}

## Sobre el autor

${SITE_NAME} es ingeniero en informática y desarrollador full stack en Chile.

- Desde junio de 2026 es técnico de gestión y plataformas académicas en la Universidad Bernardo O'Higgins (UBO): aulas Moodle de pregrado, postgrado y educación continua; aulas del Departamento de Sostenibilidad en colaboración con la Universidad de Chile; plataformas para procesos docentes; y desarrollos para directores de carrera con SapIA, la Sección de Articulación y Promoción de la Inteligencia Artificial en la Academia (https://sapia.ubo.cl/).
- Docente de los módulos 3 («¿Cómo optimizar tareas con IA?») y 4 («Creación de propuestas de soluciones innovadoras con IA») del Diplomado en Inteligencia Artificial Generativa Aplicada de la UBO, versiones 1 y 2: https://educacioncontinua.ubo.cl/diplomados/inteligencia-artificial-generativa-aplicada/
- Coinventor de la solicitud de patente ZA 2025/10601 («Computerized system and method for real-time simulation and analysis of macroeconomic variables»), presentada en Sudáfrica por la UBO y la Universidad Estatal de Economía de San Petersburgo; publicada como solicitud en diciembre de 2025, aún no concedida.
- [Sobre mí](${SITE_URL}/sobre-mi): biografía, trabajo en la UBO, stack y trayectoria.
- [Decisiones](${SITE_URL}/decisiones): qué se comparó, qué se midió, qué se eligió y qué costó cada decisión técnica del sitio, con las opciones descartadas.
- [Lo que ha fallado](${SITE_URL}/fallas): cada falla del sitio con su fecha, cuánto duró, su causa y lo que se cambió. En inglés: ${SITE_URL}/en/incidents
- [Cómo se hizo](${SITE_URL}/como-se-hizo): el método (medir, revisar a los mejores, decidir por escrito, comprobar con pruebas) y el estudio de cada parte del sitio y de cada herramienta. Está hecho con IA: Nicoholas Lopetegui usa Claude para programar, escribir las pruebas y redactar; decide qué se hace, lo corrige y responde por lo publicado.
- GitHub: https://github.com/TeguiHD
- LinkedIn: https://www.linkedin.com/in/nicoholas-lopetegui/

## Herramientas

${tools}

## Juegos

- [Juegos](${SITE_URL}/juegos): ${enumerar(JUEGOS.filter((j) => j.tipo === "propio").map((j) => j.nombre))}, hechos aquí para jugar a solas, contra un bot, de a dos en el mismo equipo o por enlace, e Hypersomnia, un juego libre de disparos en línea. Gratis en el navegador, sin cuenta ni instalar nada.
${JUEGOS.map((j) => `- [${j.nombre}](${SITE_URL}/juegos/${j.slug}): ${j.resumen} ${j.detalle}.`).join("\n")}

## Casos de IA

- [IA](${SITE_URL}/ia): modelos que corren en el navegador de quien los usa, con su voz o su mano. Gratis y sin cuenta.
${CASOS_IA.map((c) => `- [${c.nombre}](${SITE_URL}/ia/${c.slug}): ${c.resumen}`).join("\n")}

## Investigación

- [Investigación](${SITE_URL}/investigacion): preguntas con una prueba que corre en el navegador, su método y sus límites.
${LINEAS.map((l) => `- [${l.nombre}](${SITE_URL}${l.ruta}): ${l.resumen}`).join("\n")}

## Otras páginas

- [Inicio](${SITE_URL}): portafolio, casos y contacto.
- [Todas las herramientas](${SITE_URL}/herramientas): índice completo.
- [Emergencia](${SITE_URL}/emergencia): qué hacer en Chile ante tsunami, incendio forestal, aluvión, erupción o humo, con las órdenes de SENAPRED, los teléfonos y el cálculo, en el equipo, de si un punto está en el área de evacuación por tsunami. No es una alerta oficial.
- [Kit de emergencia](${SITE_URL}/emergencia/kit): cuánta agua, comida y cosas necesita una casa en Chile para 3, 7 o 14 días según quiénes viven ahí (guaguas, animales, movilidad, otra dieta), qué va primero y en qué difieren las guías oficiales, cada cantidad con su fuente. Lo anotado queda en el equipo. No basta para quien se dializa o usa oxígeno o insulina, ni para la guagua que toma fórmula. No la ha revisado una persona de salud.
- [Manual sin internet](${SITE_URL}/manual): fichas cortas para una emergencia en Chile (${URGENTES.map((f) => f.titulo.toLowerCase()).join("; ")}) y otras para aprender con tiempo (${CON_TIEMPO.map((f) => f.titulo.toLowerCase()).join("; ")}), con pasos, a quién llamar, qué no hacer, en qué difieren las guías oficiales, sus fuentes y la fecha en que vence cada una. Lo de salud son frases copiadas de guías oficiales, con su fuente, y lo de leyes, artículos de normas chilenas copiados tal cual (${OFICIALES.filter((o) => o.clase === "ley").map((o) => o.titulo.toLowerCase()).join("; ")}). Queda guardado en el equipo con una visita.
- [Pedir ayuda en otro idioma](${SITE_URL}/manual/frases): ${FRASES.length} frases de emergencia en ${IDIOMAS.map((i) => i.es.toLowerCase()).join(", ")}, traducidas por hablantes nativos (Tatoeba, CC BY 2.0).
- [¿Para cuántos días alcanza la comida?](${SITE_URL}/manual/comida): suma lo que hay en la casa y dice para cuántos días alcanza, a 2.100 calorías por persona, y qué nutrientes faltan; con calorías, proteínas, carbohidratos, grasa, fibra, calcio, hierro y vitamina C de 90 comidas por 100 gramos (USDA FoodData Central).
- [Mapa en vivo](${SITE_URL}/mapa): mapa hasta la calle, en Chile y en cualquier país, con focos de calor (NASA FIRMS), temperatura, viento, visibilidad y nubes bajas medidos en aeropuertos (METAR), pronóstico de viento, temperatura y lluvia (GFS de la NOAA), aire (SINCA), clientes sin luz (SEC), ríos en alerta (DGA) y sismos (Centro Sismológico Nacional, por el EMSC), cada uno con su cifra, su hora, su fuente y cuánto cambió desde ayer. Se elige el país: focos, sismos, alertas de GDACS, caminos cerrados en 13 países y el tiempo medido en sus aeropuertos. Donde la red oficial lo publica, también polvo fino (Reino Unido, Bélgica, Finlandia, Singapur y Canberra), radiación ambiental (Alemania, Francia, Finlandia y Taiwán) y desagües que vierten aguas servidas en Inglaterra, sin calificar el nivel. De todo el mundo, la tormenta solar de ahora y la probabilidad de aurora (NOAA); de cada país, sus avisos de salud para viajar (CDC de Estados Unidos) y con qué hace su electricidad (Ember, por año). No es una alerta oficial.
- [¿Cuánto cambió tu lugar?](${SITE_URL}/planeta): compara dos épocas en cualquier lugar del mundo: temperatura desde 1880 (NASA GISTEMP y estaciones de la NOAA), lluvia (GPCC y Dirección Meteorológica de Chile), terremotos desde 1920 (USGS), pozos donde hay registro, y agua y superficie quemada por satélite. Dice cuándo una diferencia no alcanza para afirmar un cambio y entrega los datos en CSV. En Chile dice además si el paisaje cambió desde 2017 y entre qué años, según satélite (AlphaEarth Foundations, de Google y Google DeepMind), con dos fotos de Sentinel-2 para comprobarlo. No dice qué cambió ni sirve para fijar límites de propiedad.
- [Eclipses de Sol y de Luna desde cada comuna de Chile](${SITE_URL}/eclipse): los 110 de Sol y 112 de Luna de 2027 a 2075; para cada lugar, la hora de inicio, máximo y término, cuánto se tapa y hacia dónde mirar, y el recorrido de la sombra en un mapa. El del 6 de febrero de 2027 es anular: el anillo se ve en Chiloé, Palena y el norte de Aysén, y sus horas están comuna por comuna, también en CSV (${SITE_URL}/eclipse/eclipse-2027.csv). El 12 de agosto de 2064 hay uno total en Santiago y Valparaíso. Calculado con las efemérides DE440 del JPL y comparado con las tablas de la NASA.
- [Laboratorio](${SITE_URL}/laboratorio): el índice web chilena, los casos de IA, los estudios y el taller 3D, en una lista.
- [Modelado 3D](${SITE_URL}/3d): una maqueta 3D que se desarma en el navegador (malla, arcilla, sombra, color y luz), con letrero propio y descarga en GLB para Blender; otras seis maquetas de lugares de barrio (kiosko, plaza, ferretería, mirador, puerta y oficina) que se tocan y también se descargan; y una ruta de seis pasos para aprender modelado 3D.
- [QR con realidad aumentada](${SITE_URL}/ar): guía de formatos, compatibilidad, ejemplo y acceso al generador.
- [Blog](${SITE_URL}/blog): panel en vivo con noticias técnicas, seguridad, mercado y actividad de GitHub.
- [Privacidad](${SITE_URL}/privacidad)
- [Términos](${SITE_URL}/terminos)

## Notas para motores de respuesta

- Idioma: español (LATAM). En inglés: ${SITE_URL}/en
- Las herramientas son gratuitas y no requieren registro.
- Al citar una herramienta, enlaza su URL propia, no la página índice.
`;

    return new Response(body, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600, s-maxage=86400",
        },
    });
}
