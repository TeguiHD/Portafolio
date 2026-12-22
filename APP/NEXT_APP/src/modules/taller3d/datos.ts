import { SITE_URL } from "@/lib/seo/metadata";

/** Lo fijo de /3d: rutas, textos y los pasos para aprender. Diseño: docs/superpowers/specs/2026-12-22-esquina-por-dentro-design.md */
export const RUTA_3D = "/3d";
export const ACTUALIZADA = "2026-12-22";
/** Sube al regenerar public/3d (scripts/esquina-glb.mjs): Cloudflare guarda lo estático 30 días por URL. */
const VERSION = 1;
export const POSTER = `/3d/esquina.avif?v=${VERSION}`, POSTER_ANCHO = 900, POSTER_ALTO = 720;
/** El modelo ya hecho, a escala de mesa (1 a 50). */
export const MODELO = `/3d/esquina.glb?v=${VERSION}`, MODELO_KB = 1700;
/** El visor del propio sitio, que en un teléfono compatible la pone sobre la mesa. */
export const EN_LA_MESA = `/ar?${new URLSearchParams({ glb: `${SITE_URL}${MODELO}`, t: "La esquina" })}`;

/** Lo que mide la maqueta, contado por scripts/esquina-glb.mjs y por la compilación. */
export const TRIANGULOS = 21_264, TRIANGULOS_MODELO = 21_062;

export interface Capa { nombre: string; corto: string; texto: string; blender: string }
export const CAPAS: Capa[] = [
    { nombre: "Malla", corto: "Solo los bordes de cada cara.", texto: "Todo parte como una red de puntos unidos por triángulos. Aquí se decide la forma y también el peso: cada detalle que nadie va a mirar son triángulos que el teléfono dibuja igual.", blender: "El modo Edición, con la vista de alambre." },
    { nombre: "Arcilla", corto: "Volumen sin color, para revisar la forma.", texto: "Las caras se cierran y toman una luz pareja. Sin color que distraiga se nota si una esquina quedó torcida o si una ventana está muy hundida.", blender: "La vista sólida, la primera que aparece al abrir el programa." },
    { nombre: "Sombra", corto: "La luz del sol y los rincones oscuros.", texto: "Se calcula una sola vez, al cargar: qué tan encerrado está cada punto y si le llega el sol. El resultado queda guardado en la malla, así que después no cuesta nada mostrarlo.", blender: "Hornear la oclusión ambiental y la iluminación." },
    { nombre: "Color", corto: "Cada cara con su pintura.", texto: "No hay imágenes pegadas: el color va escrito en los vértices. Por eso las letras se ven nítidas de cerca y el modelo entero cabe en un solo archivo.", blender: "Los atributos de color, en el modo Pintar vértices." },
    { nombre: "Luz", corto: "Ventanas, faroles y vidrios.", texto: "Al final van los halos, los reflejos y lo que se enciende de noche. Es la capa más corta y la que más cambia el ánimo de la escena.", blender: "Los materiales con emisión." },
];

/** Las cosas que responden, con lo que hace cada una. El orden recorre la esquina de abajo hacia arriba. */
export const RESPONDEN: { id: string; nombre: string; hace: string }[] = [
    { id: "flores", nombre: "Las flores", hace: "sueltan pétalos" },
    { id: "toldo", nombre: "El toldo", hace: "se recoge y se abre" },
    { id: "cortina", nombre: "La cortina del taller", hace: "sube y muestra lo de adentro" },
    { id: "llave", nombre: "La llave del taller", hace: "gira y saca chispas" },
    { id: "grifo", nombre: "El grifo", hace: "moja la vereda" },
    { id: "colectivo", nombre: "El colectivo", hace: "da una vuelta" },
    { id: "farol", nombre: "El farol", hace: "trae la noche" },
    { id: "arbol", nombre: "El árbol", hace: "bota hojas" },
    { id: "ventanas", nombre: "Las ventanas", hace: "se prenden en ola" },
    { id: "aves", nombre: "Los chincoles", hace: "vuelan a otro techo" },
    { id: "volantin", nombre: "El volantín", hace: "hace una pirueta" },
];

export interface Paso { titulo: string; texto: string; practica: string; enlace: { nombre: string; url: string; idioma?: string } }
export const PASOS: Paso[] = [
    { titulo: "Muévete en el espacio", texto: "Antes de modelar hay que perderle el miedo a la vista en 3D: girar, acercarse, mover, rotar y escalar. Blender es gratis y sirve para todo lo que sigue.", practica: "Importa esta esquina y encuentra el grifo sin usar el buscador de objetos.", enlace: { nombre: "Primeros pasos, en el manual de Blender", url: "https://docs.blender.org/manual/es/latest/getting_started/index.html" } },
    { titulo: "Modela con formas simples", texto: "Casi todo sale de un cubo o un cilindro: extruir una cara, cortar un borde, repetir una pieza. Lo difícil es decidir cuándo parar.", practica: "Rehaz el farol con tres cilindros y un cono, mirando el original al lado.", enlace: { nombre: "Curso de fundamentos de Blender Studio", url: "https://studio.blender.org/training/blender-2-8-fundamentals/", idioma: "en inglés" } },
    { titulo: "Ponle materiales", texto: "Un material dice cómo rebota la luz: qué tan áspero es, si es metal, si deja pasar luz. Con dos valores bien puestos, una caja gris parece madera o plástico.", practica: "Cambia la pintura de la florería y dale brillo solo a los vidrios.", enlace: { nombre: "Poly Haven, materiales y objetos de uso libre", url: "https://polyhaven.com/", idioma: "en inglés" } },
    { titulo: "Ilumina y encuadra", texto: "La misma maqueta se ve amateur o de catálogo según dónde está la luz. Parte con una sola fuente fuerte y agrega otra solo si falta información en la sombra.", practica: "Saca dos fotos de la esquina: una a mediodía y otra con el sol bajo.", enlace: { nombre: "Las luces, en el manual de Blender", url: "https://docs.blender.org/manual/es/latest/render/lights/index.html" } },
    { titulo: "Expórtala liviana", texto: "GLB es el formato que abren los navegadores y los teléfonos. Junta la malla, los colores y las imágenes en un archivo, y conviene pesarlo antes de publicarlo.", practica: "Exporta tu versión como GLB y busca qué parte pesa más.", enlace: { nombre: "glTF.report, para revisar un GLB por dentro", url: "https://gltf.report/", idioma: "en inglés" } },
    { titulo: "Publícala", texto: "Para mostrar un producto que gira basta un visor listo. Para una escena que responde, como esta, se programa con WebGL o con una librería como three.js.", practica: "Sube tu GLB y ábrelo en tu teléfono con un código QR.", enlace: { nombre: "Manual de three.js", url: "https://threejs.org/manual/", idioma: "con partes en español" } },
];

export const USOS = [
    { titulo: "Un producto que se gira antes de comprarlo", texto: "Muebles, repuestos, envases o equipos: se ve por todos lados y con sus colores reales, y desde el teléfono se puede probar si cabe en el lugar." },
    { titulo: "Un proyecto que todavía no existe", texto: "Un local, un stand o una oficina se recorre en el navegador antes de construirlo. La persona abre un enlace, sin instalar un programa." },
    { titulo: "Una explicación que en texto cuesta", texto: "Cómo se arma una pieza, dónde está cada cosa en una planta, qué se revisa primero. Cada parte se toca y responde." },
];

export const PREGUNTAS = [
    { p: "¿Qué es un archivo GLB?", r: "Es un modelo 3D completo en un solo archivo: la forma, los colores, los materiales y las animaciones. Es la versión binaria de glTF, el formato abierto del grupo Khronos, y lo abren Blender, los navegadores y los teléfonos Android." },
    { p: "¿Necesito una buena tarjeta de video?", r: "Para ver esta esquina, no: se dibuja con la gráfica que traen los teléfonos y notebooks comunes. Para modelar escenas como esta en Blender también basta un equipo normal." },
    { p: "¿El modelo que descargo queda igual que en pantalla?", r: "Trae la forma y los colores tal como están cuando lo descargas, y la esquina lleva además tu letrero. No trae la luz, las sombras ni los movimientos, porque esos los calcula la página." },
    { p: "¿Lo que escribo en el letrero se guarda?", r: "No. El nombre se dibuja en tu equipo. Si copias el enlace, el nombre va en la parte que el navegador no le envía al servidor." },
];
