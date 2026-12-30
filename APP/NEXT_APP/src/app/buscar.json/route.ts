import { CASOS_IA } from "@/lib/ia";
import { CATEGORIAS, EDICION, RUTA, categoriaPorId } from "@/lib/indice/datos";
import { LINEAS } from "@/lib/investigacion";
import { JUEGOS } from "@/lib/juegos";
import { RUTA_MANUAL, rutaFicha } from "@/modules/manual/documento";
import { FICHAS } from "@/modules/manual/fichas";
import type { Entrada } from "@/lib/buscar";
import { TOOLS_SEO } from "@/lib/seo/tools-content";
import { SERVICIOS } from "@/lib/servicios";
import { DEFAULT_TOOL_REGISTRY } from "@/lib/tool-registry";

/** El índice del buscador del sitio (Buscador.tsx): sale de los mismos registros que las páginas y se pide recién al abrirlo. */
export const dynamic = "force-static";

export function GET() {
    const l: Entrada[] = [
        ...DEFAULT_TOOL_REGISTRY.map((t): Entrada => { const s = TOOLS_SEO[t.slug]; return { t: t.name, q: t.description, u: `/herramientas/${t.slug}`, g: "Herramientas", k: [t.slug, t.alias, s?.primaryKeyword, ...(s?.secondaryKeywords ?? [])].filter(Boolean).join(" ") }; }),
        ...JUEGOS.map((j): Entrada => ({ t: j.nombre, q: j.resumen, u: `/juegos/${j.slug}`, g: "Juegos", k: `juego jugar ${j.slug} ${j.genero}` })),
        ...SERVICIOS.map((s): Entrada => ({ t: s.nombre, q: s.gana, u: `/servicios/${s.slug}`, g: "Páginas", k: "servicio contratar cotizar precio desarrollo web" })),
        { t: "Servicios", q: "Qué hago a medida y para quién", u: "/servicios", g: "Páginas", k: "contratar cotizar desarrollo web" },
        { t: "Contacto", q: "Escríbeme sobre tu proyecto", u: "/contacto", g: "Páginas", k: "hablar correo email mensaje cotizar" },
        { t: "Proyectos", q: "Lo que ya está funcionando", u: "/#proyectos", g: "Páginas", k: "trabajos casos portafolio" },
        { t: "Sobre mí", q: "Quién es Nicoholas Lopetegui", u: "/sobre-mi", g: "Páginas", k: "nicoholas lopetegui trayectoria experiencia cv curriculum" },
        { t: "Blog", q: "Seguridad, IA y desarrollo, con fuentes oficiales", u: "/blog", g: "Páginas", k: "noticias titulares uf dolar" },
        { t: "Casos de IA", q: "Modelos que corren en tu navegador", u: "/ia", g: "Páginas", k: "inteligencia artificial" },
        ...CASOS_IA.map((c): Entrada => ({ t: `IA: ${c.nombre}`, q: c.resumen, u: `/ia/${c.slug}`, g: "Páginas", k: "inteligencia artificial" })),
        { t: "Investigación", q: "Experimentos que puedes hacer tú", u: "/investigacion", g: "Páginas", k: "estudio prueba" },
        ...LINEAS.map((x): Entrada => ({ t: x.nombre, q: x.resumen, u: x.ruta, g: "Páginas", k: `${x.busca} ${x.pregunta}` })),
        { t: "Emergencia", q: "Qué hacer en un tsunami, incendio, aluvión, volcán o con humo", u: "/emergencia", g: "Páginas", k: "tsunami incendio evacuacion aluvion volcan humo bomberos ambulancia carabineros 131 132 133 130 punto de encuentro sismo terremoto" },
        { t: "Kit de emergencia", q: "Cuánta agua, comida y remedios necesita tu casa, y qué va primero", u: "/emergencia/kit", g: "Páginas", k: "mochila de emergencia agua bidones comida pilas linterna radio botiquin terremoto corte de luz familia guagua mascotas lista de compras" },
        { t: "Manual sin internet", q: "Qué hacer sin luz, señal ni ayuda, paso a paso", u: RUTA_MANUAL, g: "Páginas", k: "manual supervivencia sin internet offline fichas emergencia corte de luz sin senal" },
        ...FICHAS.map((f): Entrada => ({ t: f.titulo, q: "Ficha del manual sin internet", u: rutaFicha(f.id), g: "Páginas", k: f.sinonimos.join(" ") })),
        { t: "Mapa en vivo", q: "Fuego, lluvia, aire, luz y sismos, en Chile o en otro país", u: "/mapa", g: "Páginas", k: "mapa incendios temblores viento temperatura cortes de luz contaminacion clima tiempo comuna calles esquina tsunami mundo caminos cerrados cortes de ruta radiacion contaminacion del aire del agua aguas servidas" },
        { t: "Eclipse del 6 de febrero de 2027", q: "A qué hora se ve en tu comuna y cuánto se tapa el Sol", u: "/eclipse", g: "Páginas", k: "eclipse solar anular anillo de fuego sol luna febrero 2027 hora lentes chiloe castro aysen santiago" },
        { t: "¿Cuánto cambió tu lugar?", q: "Temperatura, lluvia, terremotos y pozos de cualquier lugar, antes y ahora, y sus datos en CSV", u: "/planeta", g: "Páginas", k: "cambio climatico linea de tiempo historia clima sismos napas subterraneas agua planeta csv descargar datos comparar años" },
        { t: "Laboratorio", q: "Estudios, IA y mediciones, en una lista", u: "/laboratorio", g: "Páginas", k: "experimentos pruebas investigacion ia indice" },
        { t: "Taller 3D", q: "Seis maquetas para tocar, armar y descargar", u: "/3d", g: "Páginas", k: "modelado blender glb maqueta" },
        { t: "Cómo se hizo", q: "Qué se midió y qué se decidió en cada parte", u: "/como-se-hizo", g: "Páginas", k: "estudio tecnologia ia claude" },
        { t: "Decisiones", q: "Qué comparé, qué medí y qué dejé fuera", u: "/decisiones", g: "Páginas", k: "criterio arquitectura ingenieria go rust cache dependencias" },
        { t: "Lo que ha fallado", q: "Cada falla del sitio, su causa y qué cambió", u: "/fallas", g: "Páginas", k: "incidentes caidas errores postmortem estado" },
        { t: "In English", q: "Who I am and how to check it", u: "/en", g: "Páginas", k: "english ingles" },
        { t: "Modo escritorio", q: "El sitio en ventanas, como un computador", u: "/escritorio", g: "Páginas", k: "windows ventanas" },
        { t: "Portal de clientes", q: "Tu cotización, con la clave que te envié", u: "/cotizacion", g: "Páginas", k: "propuesta firmar" },
        { t: "Índice de la Web Chilena", q: "Los sitios públicos de Chile, medidos uno por uno", u: RUTA, g: "Páginas", k: "ranking municipalidades universidades ministerios" },
        { t: "Revisa tu sitio", q: "Doce controles de seguridad para cualquier dirección", u: `${RUTA}/revisa-tu-sitio`, g: "Páginas", k: "seguridad https cabeceras" },
        ...CATEGORIAS.map((c): Entrada => ({ t: `${c.plural} de Chile`, q: "Ranking de sus sitios", u: `${RUTA}/${c.ruta}`, g: "Índice web chilena" })),
        ...EDICION.sitios.map((s): Entrada => ({ t: s.nombre, u: `${RUTA}/${categoriaPorId(s.categoria)!.ruta}/${s.slug}`, g: "Índice web chilena" })),
    ];
    return Response.json(l);
}
