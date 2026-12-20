/**
 * El calendario de adviento: un regalo por día del 1 al 26 de diciembre (el índice es el día menos uno). Cada regalo es
 * un rincón del sitio que sirve en esa fecha (la cena, los regalos, las vacaciones), como las sorpresas diarias de diciembre
 * de Bing o los calendarios de adviento de diseño web.
 * Una prueba comprueba que cada enlace responde.
 */
export interface Regalo { texto: string; href: string; enlace: string }

export const REGALOS: readonly Regalo[] = [
    { texto: "Diciembre parte con sorteo: arma el amigo secreto y cada persona recibe su propio enlace.", href: "/herramientas/amigo-secreto", enlace: "Sortear el amigo secreto" },
    { texto: "Un ajedrez contra un bot con tres niveles, para las tardes largas.", href: "/juegos/ajedrez", enlace: "Jugar ajedrez" },
    { texto: "Arma un código QR para la invitación de la cena.", href: "/herramientas/qr", enlace: "Crear un QR" },
    { texto: "Escribe «Feliz Navidad» en el aire con el dedo frente a la cámara y la IA lo lee.", href: "/ia/lapiz", enlace: "Probar el lápiz" },
    { texto: "¿Cuánto llega a la cuenta en diciembre? Calcula tu sueldo líquido con los valores de este año.", href: "/herramientas/sueldo-liquido", enlace: "Calcular el sueldo líquido" },
    { texto: "Hay un Sudoku nuevo cada día, el mismo para todos.", href: "/juegos/sudoku", enlace: "Jugar el Sudoku de hoy" },
    { texto: "Quita el fondo de la foto familiar para la tarjeta de Navidad, sin subirla a ningún servidor.", href: "/herramientas/quitar-fondo", enlace: "Quitar el fondo" },
    { texto: "Tararea un villancico y la IA lo pasa a notas que puedes escuchar y descargar.", href: "/ia/tararea", enlace: "Tararear una melodía" },
    { texto: "¿El regalo viene de afuera? Pasa su precio en dólares a pesos con el valor de hoy.", href: "/herramientas/uf-utm", enlace: "Convertir a pesos" },
    { texto: "Saca la paleta de colores de una foto de tus adornos.", href: "/herramientas/paleta-colores", enlace: "Sacar la paleta" },
    { texto: "Reversi contra un bot: parece fácil hasta la última jugada.", href: "/juegos/reversi", enlace: "Jugar Reversi" },
    { texto: "Una clave nueva y segura para la tienda donde vas a comprar los regalos.", href: "/herramientas/claves", enlace: "Generar una clave" },
    { texto: "El sitio entero como un escritorio, con ventanas y accesos directos.", href: "/escritorio", enlace: "Abrir el modo escritorio" },
    { texto: "Buscaminas con tres niveles, y tus mejores tiempos quedan guardados.", href: "/juegos/buscaminas", enlace: "Jugar Buscaminas" },
    { texto: "Elige una foto del árbol y la IA calcula su profundidad: pasa a 3D y se mueve con el puntero.", href: "/ia/relieve", enlace: "Probar el relieve" },
    { texto: "Antes de cerrar el año: cuánto te queda líquido de una boleta de honorarios.", href: "/herramientas/boleta-honorarios", enlace: "Calcular la boleta" },
    { texto: "Escribe «Feliz Navidad» en letras gigantes para la terminal.", href: "/herramientas/banner-ascii", enlace: "Armar el letrero" },
    { texto: "Damas contra un bot, para una partida corta antes de la once.", href: "/juegos/damas", enlace: "Jugar damas" },
    { texto: "¿Quién lava la loza después de la cena? Que lo decida una ruleta, delante de todos.", href: "/herramientas/aleatorio", enlace: "Sortear con la ruleta" },
    { texto: "Cuatro en línea contra un bot que no regala nada.", href: "/juegos/cuatro-en-linea", enlace: "Jugar Cuatro en línea" },
    { texto: "Un QR con la clave del wifi para las visitas: lo escanean y quedan conectadas.", href: "/herramientas/qr", enlace: "Crear el QR del wifi" },
    { texto: "La UF y la UTM de hoy, para las cuentas de fin de año.", href: "/herramientas/uf-utm", enlace: "Ver los valores" },
    { texto: "Antevíspera: reparte a la familia en equipos para los juegos de la noche.", href: "/herramientas/aleatorio", enlace: "Armar los equipos" },
    { texto: "Nochebuena: un gato rápido mientras llega la medianoche.", href: "/juegos/gato", enlace: "Jugar al gato" },
    { texto: "Feliz Navidad. Achica las fotos de la cena antes de mandarlas al grupo.", href: "/herramientas/comprimir-imagen", enlace: "Comprimir fotos" },
    { texto: "Queda pan de pascua y ganas de jugar: Hypersomnia, en línea con otras personas.", href: "/juegos/hypersomnia", enlace: "Jugar Hypersomnia" },
];
