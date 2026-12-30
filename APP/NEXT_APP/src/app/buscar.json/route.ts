import { CASOS_IA } from "@/lib/ia";
import { CATEGORIAS, EDICION, RUTA, categoriaPorId } from "@/lib/indice/datos";
import { LINEAS } from "@/lib/investigacion";
import { JUEGOS } from "@/lib/juegos";
import { ORDENES } from "@/modules/emergencia/ordenes";
import { RUTA_MANUAL, rutaFicha, SOLO_OFICIAL } from "@/modules/manual/documento";
import { TITULO_COMIDA } from "@/modules/manual/comida/vista";
import { IDIOMAS, TITULO_FRASES } from "@/modules/manual/frases/vista";
import { BUSCA } from "@/modules/manual/oficial";
import { FICHAS } from "@/modules/manual/fichas";
import type { Entrada, Guardada } from "@/lib/buscar";
import { TOOLS_SEO } from "@/lib/seo/tools-content";
import { SERVICIOS } from "@/lib/servicios";
import { DEFAULT_TOOL_REGISTRY } from "@/lib/tool-registry";

/** Cómo dice la gente cada emergencia, y las palabras que la ponen primera. */
const URGE: Record<string, { k: string; ya: string }> = {
    tsunami: { k: "maremoto temblor terremoto ola playa mar", ya: "tsunami maremoto" }, incendio: { k: "forestal cerro casa vecino quema quemando quemandose incendiando llamas bosque pasto", ya: "incendio incendiando quema quemando fuego llamas" },
    aluvion: { k: "inundacion inundando desborde crecida barro salio lluvia", ya: "aluvion inundacion" }, volcan: { k: "ceniza lava lahar", ya: "volcan erupcion" }, humo: { k: "asfixia", ya: "humo" },
};
/** Otras palabras con que se busca algo que no las lleva en su nombre ni en su resumen. */
const OTRAS: Record<string, string> = {
    "cinco-letras": "wordle", carioca: "naipes baraja", solitario: "naipes baraja", traduce: "traductor traducir", trino: "pajaro pajaros", limpia: "mejorar audio grabacion sonido", colorea: "pintar viejas viejos abuela restaurar",
    "sistemas-internos": "inventario bodega excel planilla compras pedidos aprobar demo ejemplo erp", "herramientas-web": "automatizar excel planilla app aplicacion", "inteligencia-artificial": "chatbot asistente",
};
const con = (k: string, slug: string) => (OTRAS[slug] ? `${k} ${OTRAS[slug]}` : k);

/** El índice del buscador del sitio (Buscador.tsx): sale de los mismos registros que las páginas y se pide recién al abrirlo. */
export const dynamic = "force-static";

export function GET() {
    const l: Guardada[] = [
        ...DEFAULT_TOOL_REGISTRY.map((t): Entrada => { const s = TOOLS_SEO[t.slug]; return { t: t.name, q: t.description, u: `/herramientas/${t.slug}`, g: "Herramientas", k: [t.slug, t.alias, s?.primaryKeyword, ...(s?.secondaryKeywords ?? [])].filter(Boolean).join(" ") }; }),
        ...JUEGOS.map((j): Entrada => ({ t: j.nombre, q: j.resumen, u: `/juegos/${j.slug}`, g: "Juegos", k: con(`juego jugar ${j.slug} ${j.genero}`, j.slug) })),
        ...SERVICIOS.map((s): Entrada => ({ t: s.nombre, q: s.gana, u: `/servicios/${s.slug}`, g: "Páginas", k: con(`servicio contratar cotizar desarrollo web ${s.slug}`, s.slug) })),
        { t: "Herramientas", q: "Gratis y sin registro", u: "/herramientas", g: "Páginas", k: "gratis" },
        { t: "Juegos", q: "Gratis, solo o por enlace", u: "/juegos", g: "Páginas", k: "jugar juego" },
        { t: "Privacidad", q: "Qué se guarda de tu visita y qué no", u: "/privacidad", g: "Páginas", k: "datos personales cookies" },
        { t: "Servicios", q: "Qué hago a medida y para quién", u: "/servicios", g: "Páginas", k: "contratar cotizar cotizacion presupuesto cuanto cuesta cobras cobran cobrar vale valor precio desarrollo programador desarrollador necesito quiero hacer crear una pagina web sitio tienda online vender por internet software sistema a medida empresa pyme negocio" },
        { t: "Contacto", q: "Escríbeme sobre tu proyecto", u: "/contacto", g: "Páginas", k: "hablar correo email mensaje cotizar" },
        { t: "Proyectos", q: "Lo que ya está funcionando", u: "/#proyectos", g: "Páginas", k: "trabajos casos portafolio" },
        { t: "Sobre mí", q: "Quién es Nicoholas Lopetegui", u: "/sobre-mi", g: "Páginas", k: "nicoholas lopetegui trayectoria experiencia cv curriculum quien hizo este sitio dueño autor" },
        { t: "Blog", q: "Seguridad, IA y desarrollo, con fuentes oficiales", u: "/blog", g: "Páginas", k: "noticias titulares uf dolar" },
        { t: "Casos de IA", q: "Modelos que corren en tu navegador", u: "/ia", g: "Páginas", k: "inteligencia artificial" },
        ...CASOS_IA.map((c): Entrada => ({ t: `IA: ${c.nombre}`, q: c.resumen, u: `/ia/${c.slug}`, g: "Páginas", k: con("inteligencia artificial", c.slug) })),
        { t: "Investigación", q: "Experimentos que puedes hacer tú", u: "/investigacion", g: "Páginas", k: "estudio prueba" },
        ...LINEAS.map((x): Entrada => ({ t: x.nombre, q: x.resumen, u: x.ruta, g: "Páginas", k: `estudio investigacion ${x.busca} ${x.pregunta}` })),
        ...ORDENES.map((o): Entrada => ({ t: o.si, q: o.orden, u: `/emergencia#${o.id}`, g: "Páginas", k: `emergencia ${o.id} ${URGE[o.id]?.k ?? ""} ${o.fuente.n}`, ya: URGE[o.id]?.ya ?? o.id })),
        { t: "Alguien está herido o enfermo", q: "Llama al 131, ambulancia", u: `${RUTA_MANUAL}#herido`, g: "Páginas", k: "emergencia telefono numero samu primeros auxilios enferma mal quemo no respira respirar infarto duele pecho desmayo desmayado ahoga ahogo ahogada atragantado sangre sangra corte quemadura intoxicado convulsion accidente choque choco chocaron atropellaron golpe herida cuchillo araña rincon picadura mordedura dolor pila trago tragaron corriente electrocuto cayo caida escalera", ya: "pecho trago electrocuto respira infarto desmayo desmayado ahoga ahogada atragantado sangre sangra quemadura intoxicado convulsion accidente choco chocaron atropellaron herida cuchillo auxilios" },
        { t: "Te están pegando o amenazando", q: "Llama al 133, Carabineros", u: `${RUTA_MANUAL}#telefonos`, g: "Páginas", k: "emergencia violencia intrafamiliar marido pareja pololo pega pego golpea golpeo amenaza amenazan abuso", ya: "violencia amenaza amenazan golpea" },
        { t: "Alguien no da más", q: "Llama al *4141, gratis y a toda hora", u: `${RUTA_MANUAL}#animo`, g: "Páginas", k: "emergencia suicidio suicidarse ahorcarse ahorcarme ahorcar matar matarme quiero morir morirme vivir triste angustia depresion ansiedad crisis salud mental", ya: "suicidio suicidarse ahorcarse ahorcarme matarme morirme vivir" },
        { t: "Emergencia", q: "Qué hacer en un tsunami, incendio, aluvión, volcán o con humo", u: "/emergencia", g: "Páginas", k: "tsunami incendio evacuacion aluvion volcan humo bomberos ambulancia carabineros 131 132 133 130 punto de encuentro sismo terremoto olor fuga de gas" },
        { t: "Kit de emergencia", q: "Cuánta agua, comida y remedios necesita tu casa, y qué va primero", u: "/emergencia/kit", g: "Páginas", k: "mochila de emergencia agua bidones comida pilas linterna radio botiquin terremoto corte de luz familia guagua mascotas lista de compras" },
        { t: "Manual sin internet", q: "Qué hacer sin luz, señal ni ayuda, paso a paso", u: RUTA_MANUAL, g: "Páginas", k: "manual supervivencia sin internet offline fichas emergencia corte de luz sin senal" },
        { t: TITULO_FRASES, q: `Frases de emergencia en ${IDIOMAS.length} idiomas`, u: rutaFicha("frases"), g: "Páginas", k: "traducir traduccion traductor idiomas ingles frances portugues chino creole haitiano turista extranjero" },
        { t: TITULO_COMIDA, q: "Y qué trae cada comida: calorías, proteínas y vitaminas", u: rutaFicha("comida"), g: "Páginas", k: "calorias kcal proteinas carbohidratos hierro fibra tabla nutricional alimentos racion despensa" },
        ...SOLO_OFICIAL.map((o): Entrada => ({ t: o.titulo, q: o.clase === "ley" ? "Qué dice la ley, artículo por artículo" : "Lo que dicen las guías oficiales", u: rutaFicha(o.id), g: "Páginas", k: BUSCA[o.id] ?? "" })),
        ...FICHAS.map((f): Entrada => ({ t: f.titulo, q: "Ficha del manual sin internet", u: rutaFicha(f.id), g: "Páginas", k: f.sinonimos.join(" ") })),
        { t: "Mapa en vivo", q: "Fuego, lluvia, aire, luz y sismos, en Chile o en otro país", u: "/mapa", g: "Páginas", k: "mapa incendios temblores viento temperatura cortes de luz contaminacion clima tiempo comuna calles esquina tsunami mundo caminos cerrados cortes de ruta tormenta solar aurora austral gps brotes viajar electricidad radiacion contaminacion del aire del agua aguas servidas" },
        { t: "¿Hay niebla en el aeropuerto?", q: "Hasta dónde se ve y qué tan bajas están las nubes, medido en la pista", u: "/mapa#ver=aeropuertos", g: "Páginas", k: "vuelo atrasado cancelado avion neblina camanchaca visibilidad aeropuerto iquique santiago concepcion puerto montt" },
        { t: "Eclipses desde tu comuna", q: "El del 6 de febrero de 2027 y los que vienen: la hora, cuánto se tapa y por dónde pasa la sombra", u: "/eclipse", g: "Páginas", k: "eclipse eclipses solar lunar anular total anillo de fuego luna roja sangre sol luna febrero 2027 2029 2034 2048 2064 proximo calendario ruta mapa hora lentes chiloe castro aysen santiago" },
        { t: "¿Cuánto cambió tu lugar?", q: "Paisaje, temperatura, lluvia, terremotos y pozos de un lugar, antes y ahora, y sus datos en CSV", u: "/planeta", g: "Páginas", k: "cambio climatico linea de tiempo historia clima sismos napas subterraneas agua planeta csv descargar datos comparar años fotos satelite antes y despues paisaje bosque tala construccion incendio sentinel google alphaearth" },
        { t: "Laboratorio", q: "Estudios, IA y mediciones, en una lista", u: "/laboratorio", g: "Páginas", k: "experimentos pruebas investigacion ia indice" },
        { t: "Taller 3D", q: "Siete maquetas para tocar y descargar", u: "/3d", g: "Páginas", k: "modelado blender glb maqueta" },
        { t: "Cómo se hizo", q: "Qué se midió y qué se decidió en cada parte", u: "/como-se-hizo", g: "Páginas", k: "estudio tecnologia ia claude" },
        { t: "Decisiones", q: "Qué comparé, qué medí y qué dejé fuera", u: "/decisiones", g: "Páginas", k: "criterio arquitectura ingenieria go rust cache dependencias" },
        { t: "Lo que ha fallado", q: "Cada falla del sitio, su causa y qué cambió", u: "/fallas", g: "Páginas", k: "incidentes caidas errores postmortem estado" },
        { t: "In English", q: "Who I am and how to check it", u: "/en", g: "Páginas", k: "english ingles" },
        { t: "Modo escritorio", q: "El sitio en ventanas, como un computador", u: "/escritorio", g: "Páginas", k: "windows ventanas" },
        { t: "Portal de clientes", q: "Tu cotización, con la clave que te envié", u: "/cotizacion", g: "Páginas", k: "propuesta firmar" },
        { t: "Índice de la Web Chilena", q: "Sitios de instituciones públicas y universidades, medidos uno por uno", u: RUTA, g: "Páginas", k: "ranking municipalidades universidades ministerios" },
        { t: "Revisa tu sitio", q: "Seguridad, correos falsos en tu nombre y dominios parecidos", u: `${RUTA}/revisa-tu-sitio`, g: "Páginas", k: "seguridad https cabeceras correo falso suplantar spf dmarc dkim dominio parecido imitan mi empresa" },
        { t: "DMARC en Chile", q: "Qué municipalidades protegen su correo de quien se hace pasar por ellas", u: `${RUTA}/dmarc`, g: "Páginas", k: "correo falso suplantar estafa phishing protege hospital spf dkim" },
        ...CATEGORIAS.map((c): Guardada => ({ t: `${c.plural} de Chile`, q: "Ranking de sus sitios", u: `${RUTA}/${c.ruta}` })),
        ...EDICION.sitios.map((s): Guardada => ({ t: s.nombre, u: `${RUTA}/${categoriaPorId(s.categoria)!.ruta}/${s.slug}` })),
    ];
    // Una palabra repetida no ayuda a encontrar nada y sí pesa.
    return Response.json(l.map((e) => (e.k ? { ...e, k: [...new Set(e.k.split(/\s+/))].join(" ") } : e)));
}
