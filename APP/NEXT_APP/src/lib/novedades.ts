/**
 * Lo que se publicó y cuándo. Alimenta la fuente para suscribirse (/novedades.xml) y «Lo último que publiqué» del blog.
 * El título y el resumen salen del registro de cada cosa; aquí van solo la dirección y la fecha.
 */
import { CASOS_IA } from "./ia";
import { RUTA } from "./indice/calculos";
import { LINEAS } from "./investigacion";
import { JUEGOS } from "./juegos";

export interface Novedad { ruta: string; titulo: string; resumen: string; fecha: string; tipo: "Estudio" | "IA" | "Juego" | "Índice" | "Sitio" }

const FECHAS = Object.fromEntries(Object.entries({
    "2026-12-29": ["/investigacion/incendio"],
    "2026-12-28": ["/investigacion/relaves", "/investigacion/terremotos", "/investigacion/pizza", "/investigacion/bofedal", "/ia/subtitula", "/investigacion/territorio", "/juegos/antes-o-despues", "/investigacion/teclado"],
    "2026-12-26": ["/juegos/batalla-naval", "/juegos/solitario", "/juegos/se-corto-la-luz", "/juegos/garabato", "/juegos/cinco-letras", "/juegos/bachillerato"],
    "2026-12-25": ["/ia/traduce", "/ia/subraya", "/ia/letra-chica", "/ia/angulo"],
    "2026-12-24": ["/juegos/guerra-de-agua", "/juegos/carioca", "/investigacion/veneno", "/investigacion/subliminal", "/investigacion/ruido", "/investigacion/invisible", "/investigacion/idiomas", "/investigacion/hora", "/investigacion/adivinar", "/investigacion/acertijo", "/ia/trino", "/ia/sin-manos", "/ia/oido", "/ia/limpia", "/ia/encuentra", "/ia/cuenta", "/ia/colorea", "/ia/boleta"],
    "2026-12-23": ["/juegos/turno-de-noche", "/juegos/rayuela", "/juegos/dudo", "/investigacion/huella", "/investigacion/calibracion", "/investigacion/aprende", "/ia/titere", "/ia/recorta"],
    "2026-12-22": ["/juegos/taca-taca", "/juegos/la-feria", "/juegos/volantines", "/juegos/pool", "/juegos/pichanga", "/juegos/comuna"],
    "2026-12-18": ["/ia/tararea", "/ia/relieve"],
    "2026-12-17": ["/ia/voz", "/ia/lapiz"],
}).flatMap(([fecha, rutas]) => rutas.map((r) => [r, fecha]))) as Record<string, string>;
const PROPIAS: Novedad[] = [
    { ruta: "/herramientas/ubicar-foto", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Dónde es esta foto?", resumen: "Dibuja la zona del mundo donde pudo tomarse y, si es de Wikimedia Commons, de qué página salió. La foto no se sube." },
    { ruta: "/herramientas/quien-me-contacta", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Quién me contacta?", resumen: "Pega un teléfono, un correo, un enlace o una billetera y mira qué se sabe antes de contestar." },
    { ruta: "/herramientas/pistas-grabacion", tipo: "Sitio", fecha: "2026-12-30", titulo: "La velocidad de un avión, por su sonido", resumen: "Suelta un audio o un video: si pasa un avión de hélice, mide a qué velocidad iba y a qué distancia pasó." },
    { ruta: "/herramientas/nombre-de-negocio", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Está libre el nombre de tu negocio?", resumen: "El dominio, la marca, la empresa y las redes, desde un solo lugar." },
    { ruta: "/herramientas/segundos-temblor", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Cuántos segundos tendrías?", resumen: "Ocho terremotos de Chile en tiempo real: cuánto pasó en tu comuna entre el primer golpe y lo fuerte." },
    { ruta: "/herramientas/mi-cara-en-internet", tipo: "Sitio", fecha: "2026-12-30", titulo: "Mi cara en internet", resumen: "Qué hacen con tu foto tres buscadores de rostros y cómo pedirles que te saquen." },
    { ruta: "/manual/nudos", tipo: "Sitio", fecha: "2026-12-30", titulo: "Diez nudos, por lo que necesitas hacer", resumen: "Amarrar a un palo, unir dos cuerdas, tensar un toldo o cruzar dos palos: cada paso se mueve al tocarlo. Funciona sin internet." },
    { ruta: "/manual/orientarse", tipo: "Sitio", fecha: "2026-12-30", titulo: "Encontrar el norte sin brújula", resumen: "Con el teléfono plano y un lápiz, con un palo o con la Cruz del Sur. Calcula el sol y las estrellas de donde estás, sin internet." },
    { ruta: "/manual/frases", tipo: "Sitio", fecha: "2026-12-30", titulo: "Pedir ayuda en otro idioma", resumen: "Cincuenta y cinco frases para una emergencia en diez idiomas, traducidas por hablantes nativos. Se muestran en grande y funcionan sin internet." },
    { ruta: "/manual/comida", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Para cuántos días alcanza la comida?", resumen: "Suma lo que hay en la casa, dice para cuántos días alcanza y qué falta. Con lo que traen noventa comidas. Funciona sin internet." },
    { ruta: "/manual/me-controla-la-policia", tipo: "Sitio", fecha: "2026-12-30", titulo: "Qué dice la ley, por pregunta", resumen: "Control de identidad, intereses, fuego, combustible, drones, pesca, caza y armas: el artículo tal cual, con su enlace." },
    { ruta: "/manual/anticonceptivos", tipo: "Sitio", fecha: "2026-12-30", titulo: "Treinta temas de salud", resumen: "Lo que dicen las guías oficiales, copiado tal cual: fiebre, fracturas, embarazo, anticonceptivos con la cifra de cada uno." },
    { ruta: "/manual/radar", tipo: "Sitio", fecha: "2026-12-30", titulo: "Para aprender sin internet", resumen: "Dieciséis fichas nuevas en el manual: sembrar, guardar la cosecha, cómo funciona un motor, medir con el eco, leer el cielo. Con sus fuentes." },
    { ruta: "/servicios/sistemas-internos", tipo: "Sitio", fecha: "2026-12-30", titulo: "Un sistema interno para probar", resumen: "Pide como Taller, aprueba como Jefatura y recibe como Bodega: permisos, tope del mes, orden de compra en PDF y registro." },
    { ruta: "/indice-web-chilena/revisa-tu-sitio", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Pueden mandar correos en nombre de tu empresa?", resumen: "Escribe tu dominio y te dice si frena los correos falsos, qué línea agregar y qué dominios parecidos ya existen." },
    { ruta: "/herramientas/metadatos", tipo: "Sitio", fecha: "2026-12-30", titulo: "Lo que un archivo cuenta de ti", resumen: "Autor, empresa, lugar y texto mal tachado en fotos, documentos, videos y audios. De fotos, videos, audios, Word y PowerPoint entrega la copia limpia, sin subir nada." },
    { ruta: "/eclipse", tipo: "Sitio", fecha: "2026-12-30", titulo: "Los eclipses que verás desde tu comuna", resumen: "Los de Sol y de Luna hasta 2075: a qué hora, cuánto se tapa y por dónde pasa la sombra en el mapa. El próximo de Sol es el 6 de febrero." },
    { ruta: "/manual", tipo: "Sitio", fecha: "2026-12-29", titulo: "Manual sin internet", resumen: "Se entra por lo que falta: agua, luz, comida, techo o señal. Cada paso con su dibujo y sus fuentes. Queda en el teléfono con una visita." },
    { ruta: "/emergencia/kit", tipo: "Sitio", fecha: "2026-12-29", titulo: "Kit de emergencia: qué necesita tu casa", resumen: "Dices quiénes son, tocas lo que ya tienen y queda la lista de lo que falta, con su peso y su precio. Se imprime y abre sin internet." },
    { ruta: "/emergencia", tipo: "Sitio", fecha: "2026-12-29", titulo: "Emergencia: qué hacer ahora", resumen: "Doce situaciones, un paso por pantalla y con su dibujo: sismo, tsunami, fuego, gas o alguien herido. Las órdenes son de SENAPRED y de la SEC. Funciona sin internet." },
    { ruta: "/planeta", tipo: "Sitio", fecha: "2026-12-30", titulo: "¿Cambió tu lugar desde 2017?", resumen: "En Chile, un mapa marca dónde cambió el terreno y dos fotos de satélite lo muestran. En todo el mundo: clima, terremotos y pozos." },
    { ruta: "/mapa", tipo: "Sitio", fecha: "2026-12-29", titulo: "Qué pasa ahora, en Chile y en cualquier país", resumen: "Fuego, sismos, luz, ríos, aire y tiempo, con cuánto cambió cada uno desde ayer. Lo que tocas en el mapa dice qué es, a qué hora fue y quién lo informa." },
    { ruta: "/decisiones", tipo: "Sitio", fecha: "2026-12-27", titulo: "Las decisiones detrás de devnico.cl", resumen: "Qué se comparó, qué se midió y qué se dejó fuera, con lo que costó cada decisión." },
    { ruta: "/fallas", tipo: "Sitio", fecha: "2026-12-27", titulo: "Lo que ha fallado en devnico.cl", resumen: "Cada falla del sitio con su fecha, cuánto duró, por qué pasó y qué cambió." },
    { ruta: `${RUTA}/dmarc`, tipo: "Índice", fecha: "2026-12-27", titulo: "DMARC en Chile: qué municipalidades protegen su correo", resumen: "La lista completa, una por una, y el resto del Estado por tipo de institución." },
    { ruta: `${RUTA}/prensa`, tipo: "Índice", fecha: "2026-12-26", titulo: "Las cifras del Índice de la Web Chilena, por región", resumen: "Cuántos sitios públicos de cada región protegen su correo de la suplantación y cuántos avisan a terceros de tu visita, con frases listas para citar." },
    { ruta: "/en/poisoning", tipo: "Estudio", fecha: "2026-12-26", titulo: "How many documents does it take to poison a tiny language model?", resumen: "El estudio sobre envenenar modelos de lenguaje, en inglés." },
    { ruta: RUTA, tipo: "Índice", fecha: "2026-11-24", titulo: "Índice de la Web Chilena, diciembre de 2026", resumen: "Los sitios de 761 instituciones públicas y universidades de Chile, medidos uno por uno en siete dimensiones." },
];
export const NOVEDADES: Novedad[] = [
    ...PROPIAS,
    ...LINEAS.map((l) => ({ ruta: l.ruta, titulo: l.pregunta, resumen: l.resumen, tipo: "Estudio" as const })),
    ...CASOS_IA.map((c) => ({ ruta: `/ia/${c.slug}`, titulo: c.nombre, resumen: c.resumen, tipo: "IA" as const })),
    ...JUEGOS.map((j) => ({ ruta: `/juegos/${j.slug}`, titulo: j.nombre, resumen: j.resumen, tipo: "Juego" as const })),
].flatMap((n) => { const fecha = "fecha" in n ? n.fecha : FECHAS[n.ruta]; return fecha ? [{ ...n, fecha }] : []; }).sort((a, b) => b.fecha.localeCompare(a.fecha));
