import { RUTA_MOTOR, VERSION_STOCKFISH } from "./stockfish";

/** El motor del ajedrez, publicado junto a su licencia y su código fuente (scripts/stockfish.mjs). */
const STOCKFISH = RUTA_MOTOR.slice(0, -1);

/**
 * Los juegos del sitio. Casi todos se hicieron aquí y corren dentro de la página (src/modules/juegos/<juego>/);
 * Hypersomnia es un juego libre de otro origen, incrustado desde su sitio en un iframe aislado.
 * Diseño: docs/superpowers/specs/2026-12-16-juegos-propios-design.md.
 */
export const ORIGEN_HYPERSOMNIA = "https://play.hypersomnia.io";

/**
 * El iframe de Hypersomnia, en /juegos/hypersomnia y en el modo escritorio: corre sus scripts y guarda sus datos en su
 * propio origen, puede bloquear el puntero y abrir ventanas que salen del sandbox (el inicio de sesión con Steam o
 * Discord), y nada más: ni formularios ni navegar la página que lo contiene.
 */
export const SANDBOX_HYPERSOMNIA = "allow-scripts allow-same-origin allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";
/** Lo que la página le delega (la Permissions-Policy del sitio lo permite a ORIGEN_HYPERSOMNIA, ver src/proxy.ts). */
export const PERMISOS_HYPERSOMNIA = "fullscreen; gamepad; autoplay";

export type SlugJuego = "taca-taca" | "guerra-de-agua" | "pool" | "rayuela" | "dudo" | "carioca" | "solitario" | "se-corto-la-luz" | "garabato" | "bachillerato" | "batalla-naval" | "la-feria" | "turno-de-noche" | "comuna" | "antes-o-despues" | "cinco-letras" | "pichanga" | "volantines" | "empalme" | "colectivo" | "gato" | "cuatro-en-linea" | "ajedrez" | "buscaminas" | "sudoku" | "damas" | "reversi" | "hypersomnia";

/** Con quién se juega: el filtro de /juegos. */
export type ConQuien = "solo" | "bot" | "duo" | "linea";
export const CON_QUIEN: readonly { valor: ConQuien; nombre: string }[] = [
    { valor: "solo", nombre: "A solas" }, { valor: "bot", nombre: "Contra el bot" }, { valor: "duo", nombre: "De a dos, aquí mismo" }, { valor: "linea", nombre: "En línea" },
];

export interface Juego {
    slug: SlugJuego;
    nombre: string;
    /** Una línea: qué se hace en el juego. */
    resumen: string;
    /** Un párrafo para su página. */
    descripcion: string;
    /** Hecho aquí (corre dentro de la página) o incrustado desde su propio sitio. */
    tipo: "propio" | "incrustado";
    /** Se juega a solas (Buscaminas, Sudoku), sin el bot: cambia su título. */
    solitario?: boolean;
    /** Se puede jugar con otras personas. */
    multijugador?: boolean;
    /** Contra quién se juega, en pocas palabras («Contra el bot, de a dos o por enlace»). */
    detalle: string;
    con: readonly ConQuien[];
    genero: string;
    /** «Qué: cómo», por dispositivo. */
    controles: { pc: string[]; tactil: string[] };
    /** extras: enlaces que acompañan a la licencia (su texto y el código fuente, en los de licencia GPL). */
    creditos: { proyecto: string; licencia: string; sitio: string; extras?: { texto: string; href: string }[] }[];
    /** Solo los incrustados: dónde corre el juego (el src del iframe) y lo que baja al pulsar «Jugar», en MB. */
    url?: string;
    pesoMB?: number;
    /** Ancho y alto preferidos de su ventana en el modo escritorio (px). */
    tam: [number, number];
}

export const JUEGOS: Juego[] = [
    {
        slug: "taca-taca",
        nombre: "Taca-taca",
        resumen: "La mesa de once contra once en 3D: mueves las barras, cargas el golpe y sacas las cuentas.",
        descripcion: "Un taca-taca con física propia: la bola rebota en los costados, se cuela entre los monos y sale en diagonal si le "
            + "pegas con la orilla del pie. Llevas las barras con el mouse, el dedo o las teclas; un toque corto es un pase y mantener "
            + "carga el tiro, mientras los monos de adelante se levantan para dejarlo pasar. Se juega a cinco goles contra un bot en tres "
            + "niveles, de a dos en el mismo equipo o con alguien más por enlace, y cada quien mira la mesa desde su lado.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Futbolito",
        controles: {
            pc: ["Mover las barras: el mouse, W y S o las flechas", "Pegar: mantén y suelta el clic, Espacio o Enter", "Pausa: P", "De a dos: una persona con W, S y Espacio; la otra con flechas y Enter", "Mando: palanca para mover y A para pegar"],
            tactil: ["Mover las barras: arrastra el dedo por la mesa", "Pegar: mantén y suelta el botón, o toca con un segundo dedo", "De a dos: cada quien en su mitad; al soltar, pega"],
        },
        creditos: [],
        tam: [1240, 760],
    },
    {
        slug: "guerra-de-agua",
        nombre: "Guerra de agua",
        resumen: "Tres contra tres en un pasaje con el grifo abierto. Pistolas de agua, globos y una vecina con un balde. En 3D, contra bots o por enlace hasta seis.",
        descripcion: "Una tarde de verano en un pasaje chileno, en 3D: dos equipos de tres, pistolas de agua, globos y el grifo abierto al medio. "
            + "Quien se empapa se va a secar tres segundos y le da un punto al otro equipo. El agua se acaba: en la llave de tu lado cargas "
            + "tranquilo y en el grifo el doble de rápido, pero salpica. Los autos y las jardineras tapan el chorro, los globos pasan por "
            + "encima, y cada cierto rato una vecina tira un balde. Son dos minutos contra bots en tres niveles, o por enlace con hasta seis "
            + "personas y sin cuenta: los puestos libres los juegan bots.",
        tipo: "propio",
        multijugador: true,
        detalle: "Tres contra tres, con bots o por enlace hasta seis",
        con: ["bot", "linea"],
        genero: "Acción",
        controles: {
            pc: ["Correr: WASD o las flechas", "Apuntar: el mouse", "Regar: clic, o Espacio para que apunte solo", "Tirar un globo: clic derecho, o E", "Pausa: P o Escape", "Mando: palancas para correr y apuntar, gatillos para regar y tirar"],
            tactil: ["Correr: el dedo izquierdo, en cualquier parte", "Apuntar y regar: el dedo derecho; con un toque apunta solo", "Tirar un globo: el botón rojo, o arrástralo para elegir dónde cae"],
        },
        creditos: [],
        tam: [1240, 780],
    },
    {
        slug: "pool",
        nombre: "Pool",
        resumen: "Bola 8 sobre una mesa en 3D, con efecto, retroceso y bandas de verdad.",
        descripcion: "Una mesa de pool con física propia: la bola se desliza, rueda y guarda el efecto que le dio el taco, así que un "
            + "tiro bajo la trae de vuelta y uno de lado cambia el rebote. Apuntas con el mouse o el dedo, ves hacia dónde sale cada bola y "
            + "puedes mirar desde el taco. Se juega bola 8 contra un bot en tres niveles, de a dos en el mismo equipo o con alguien más por "
            + "enlace, sin cuenta ni descarga. La partida contra el bot queda guardada para seguirla después.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Billar",
        controles: {
            pc: ["Apuntar: mueve el mouse, o flechas izquierda y derecha (con Mayús, más fino)", "Pegar: arrastra hacia atrás y suelta, o Espacio", "Fuerza: flechas arriba y abajo", "Efecto: arrastra el punto azul de la bola blanca", "Mirar desde el taco: C", "Mover la blanca: arrástrala, o W A S D"],
            tactil: ["Apuntar: arrastra el dedo sobre la mesa, o toca un punto", "Pegar: baja la barra de fuerza y suelta", "Efecto: mueve el punto azul de la bola blanca", "Mover la blanca: arrástrala"],
        },
        creditos: [],
        tam: [1240, 760],
    },
    {
        slug: "rayuela",
        nombre: "Rayuela",
        resumen: "El deporte del tejo en 3D: apuntas a la lienza desde catorce metros, afirmas el pulso y sueltas.",
        descripcion: "La rayuela chilena, con su cajón de greda, su lienza y la cordillera al fondo. Tomas el tejo, llevas la marca a la "
            + "lienza y sueltas cuando el pulso está firme: si sostienes mucho, el brazo se cansa. El tejo resbala, se clava, deja "
            + "su huella en la greda y choca con los otros, así que un tiro rasante puede sacar la quemada del rival. Cada quemada vale dos "
            + "puntos y, si nadie quema, el más cercano vale uno. Se juega contra un bot en tres niveles, de a dos en el mismo equipo o con "
            + "alguien más por enlace, sin cuenta ni descarga.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Rayuela",
        controles: {
            pc: ["Tomar el tejo: mantén el clic, o Espacio", "Apuntar: arrastra hacia la lienza, o flechas (con Mayús, más fino)", "Lanzar: suelta el clic o la tecla", "Altura del tiro: 1 rasante, 2 normal, 3 globo", "Arrepentirse: Escape, o suelta altiro"],
            tactil: ["Tomar el tejo: mantén el dedo en la cancha", "Apuntar: arrástralo hasta que la marca quede en la lienza", "Lanzar: levanta el dedo", "Altura del tiro: los tres botones de abajo"],
        },
        creditos: [],
        tam: [1240, 760],
    },
    {
        slug: "dudo",
        nombre: "Dudo",
        resumen: "Cinco dados bajo el cacho y a cantar cuántos hay entre todos. En 3D, contra uno a cinco bots, por enlace hasta seis o solo como cacho para tu mesa.",
        descripcion: "El dudo de las sobremesas chilenas, también llamado cacho o perudo, en una mesa 3D. Todos revuelven, cada quien mira "
            + "solo sus dados y por turnos se canta cuántos hay de una pinta entre todos los cachos. Puedes subir el canto, dudar o calzar: "
            + "si dudas y era verdad, pierdes un dado; si calzas justo, recuperas uno. Los ases son comodines y al quedar con un dado se juega "
            + "una ronda de obligar. Se juega contra uno a cinco bots en tres niveles o por enlace con hasta seis personas, sin cuenta: los "
            + "dados se sellan antes de cada ronda, así que nadie puede verlos ni cambiarlos. Y si ya están en la mesa pero sin cachos, cada "
            + "teléfono sirve de cacho.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra bots, por enlace hasta seis o como cacho",
        con: ["bot", "linea"],
        genero: "Dados",
        controles: {
            pc: ["Elegir la pinta: clic en el dado, o flechas izquierda y derecha", "Cambiar la cantidad: los botones − y +, o flechas arriba y abajo", "Cantar: el botón amarillo, o Enter", "Dudar o calzar: los botones, o D y C", "Apurar a los bots y seguir: clic en la mesa, o Espacio"],
            tactil: ["Elegir la pinta: toca el dado", "Cambiar la cantidad: − y +", "Cantar, dudar o calzar: los botones de abajo", "Apurar a los bots y seguir: toca la mesa"],
        },
        creditos: [],
        tam: [1240, 780],
    },
    {
        slug: "carioca",
        nombre: "Carioca",
        resumen: "La carioca de las vacaciones: tríos, escalas y comodines, ronda a ronda. Contra uno a tres bots o por enlace hasta cuatro personas, sin cuenta.",
        descripcion: "La carioca que se juega en Chile, con dos mazos y cuatro comodines. Cada ronda pide algo distinto: dos tríos, un trío y una "
            + "escala, dos escalas, y así hasta la escala completa. En tu turno sacas una carta del mazo o del pozo y botas otra; cuando juntas "
            + "lo que pide la ronda te bajas, y desde el turno siguiente puedes botar cartas en los juegos de cualquiera. Quien se queda sin "
            + "cartas cierra la ronda y al resto le suman las suyas. Se juega a tres, seis o nueve rondas, contra bots en tres niveles o por "
            + "enlace con hasta cuatro personas: a cada una le llega su mano cifrada, y si alguien se corta, un bot juega por esa persona "
            + "hasta que vuelva.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra bots o por enlace hasta cuatro",
        con: ["bot", "linea"],
        genero: "Cartas",
        controles: {
            pc: ["Sacar: clic en el mazo o en el pozo, o M y P", "Elegir una carta: clic, o flechas y Enter", "Ordenar la mano: arrastra la carta, o Mayús y flechas", "Bajarse: el botón amarillo, o J", "Botar: arrastra la carta al pozo o a un juego, o elígela y usa B o C"],
            tactil: ["Sacar: toca el mazo o el pozo", "Elegir una carta: tócala", "Ordenar la mano: arrastra la carta", "Bajarse o botar: los botones de abajo, o arrastra la carta al pozo o a un juego"],
        },
        creditos: [],
        tam: [1240, 780],
    },
    {
        slug: "solitario",
        nombre: "Solitario",
        resumen: "El solitario de cartas de siempre, sacando una o tres. Todos los repartos se pueden ganar, y la pista te explica cada jugada.",
        descripcion: "El solitario clásico, el Klondike: ordena las cuatro pintas del as al rey moviendo cartas entre siete columnas. Puedes sacar del mazo de a una o de a tres. Cada reparto se probó antes, así que siempre hay una forma de ganar; la pista la busca desde donde vas y te dice por qué conviene esa jugada, y si ya no encuentra salida te avisa. Las cartas van solas a donde calzan con un toque, o las arrastras. Hay un reparto del día igual para todos, puedes deshacer cuanto quieras y la partida queda guardada en tu navegador.",
        tipo: "propio",
        solitario: true,
        detalle: "Sacando una o tres, y uno del día",
        con: ["solo"],
        genero: "Cartas",
        controles: {
            pc: ["Mover una carta: clic, y va a donde calza; otro clic, al siguiente lugar", "También puedes arrastrarla", "Con el teclado: flechas para elegir y Enter para mover", "Sacar del mazo: clic en el mazo"],
            tactil: ["Mover una carta: tócala, y va a donde calza", "También puedes arrastrarla", "Sacar del mazo: toca el mazo"],
        },
        creditos: [],
        tam: [1240, 800],
    },
    {
        slug: "se-corto-la-luz",
        nombre: "Se cortó la luz",
        resumen: "Cooperativo: una persona ve el tablero eléctrico y las demás tienen el manual. Hablen para devolverle la luz a cinco casas. De dos a cuatro, por enlace.",
        descripcion: "Se cortó la luz en el pasaje y hay cinco casas por arreglar. Una persona queda frente al tablero: ve tapones, cables, un "
            + "citófono, símbolos y una luz que parpadea, pero no sabe qué hacer con ellos. Las demás tienen el manual, y no ven el tablero. "
            + "Se gana describiendo bien y escuchando: equivocarse da un chispazo y cuesta quince segundos. En cada casa el tablero le toca a "
            + "otra persona, y el manual cambia en cada partida. Se juega por enlace, de dos a cuatro personas que estén juntas o al "
            + "teléfono. A solas se ven el tablero y el manual a la vez, para aprender.",
        tipo: "propio",
        multijugador: true,
        detalle: "Cooperativo por enlace, de dos a cuatro",
        con: ["solo", "linea"],
        genero: "Cooperativo",
        controles: {
            pc: ["Tablero: clic en cada parte, o Tab y Enter", "Manual: se lee, no se toca", "Avisar algo sin hablar: los botones de abajo"],
            tactil: ["Tablero: toca cada parte", "Manual: desliza para leerlo entero", "Avisar algo sin hablar: los botones de abajo"],
        },
        creditos: [],
        tam: [1180, 800],
    },
    {
        slug: "garabato",
        nombre: "Garabato",
        resumen: "Uno dibuja y los demás adivinan antes de que se acabe el tiempo. De dos a ocho por enlace, o en dos equipos con una sola pantalla.",
        descripcion: "Un juego de dibujo para la familia o los amigos. A quien le toca dibujar elige una de tres palabras y tiene ochenta segundos; el resto escribe lo que cree que es, y adivinar antes vale más. A la mitad del tiempo aparece una letra de ayuda, y si alguien está cerca se le avisa. Hay casi trescientas palabras, varias bien chilenas: marraqueta, quiltro, volantín. Se juega por enlace, de dos a ocho personas y sin cuenta, o con una sola pantalla: dos equipos se turnan y lo dicen en voz alta.",
        tipo: "propio",
        multijugador: true,
        detalle: "De dos a ocho por enlace, o en una pantalla",
        con: ["duo", "linea"],
        genero: "Dibujo",
        controles: {
            pc: ["Dibujar: mantén apretado y mueve el mouse", "Color y grosor: los botones bajo la hoja", "Adivinar: escribe y aprieta Enter"],
            tactil: ["Dibujar: desliza el dedo sobre la hoja", "Color y grosor: los botones bajo la hoja", "Adivinar: escribe y toca Probar"],
        },
        creditos: [],
        tam: [1120, 820],
    },
    {
        slug: "bachillerato",
        nombre: "Bachillerato",
        resumen: "Sale una letra y hay que llenar seis casillas antes que el resto. Contra el bot, o de dos a ocho por enlace.",
        descripcion: "El bachillerato de lápiz y papel, sin tener que contar los puntos a mano. Sale una letra y cada persona escribe un nombre, un lugar, un animal, una comida, una cosa y un oficio que empiecen con ella. Quien termina grita ¡Basta! y al resto le quedan ocho segundos. Después se revisan todas: la que nadie más puso vale diez, la repetida cinco, y si más de la mitad cree que una respuesta no vale, se cae. La primera vez hay una ronda de práctica sin reloj. Se juega contra el bot o por enlace, de dos a ocho personas y sin cuenta.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, o de dos a ocho por enlace",
        con: ["bot", "linea"],
        genero: "Palabras",
        controles: {
            pc: ["Escribir: Enter pasa a la casilla que falta", "Terminar: el botón ¡Basta!, con las seis llenas", "Revisar: clic en la respuesta que no vale"],
            tactil: ["Escribir: el teclado pasa solo a la casilla que falta", "Terminar: el botón ¡Basta!, con las seis llenas", "Revisar: toca la respuesta que no vale"],
        },
        creditos: [],
        tam: [1240, 800],
    },
    {
        slug: "batalla-naval",
        nombre: "Batalla naval",
        resumen: "Esconde tus cinco barcos y hunde los del frente. Contra el bot en tres niveles o por enlace, y si aciertas sigues disparando.",
        descripcion: "La batalla naval del cuaderno: dos mares de diez por diez y cinco barcos por lado, del buque escuela a la lancha. Los acomodas donde quieras, los giras con un toque y disparas por turnos; si aciertas, sigues. El bot fácil tira casi al azar, el medio remata lo que encuentra y el difícil calcula dónde caben los barcos que le faltan. Por enlace nadie puede mover sus barcos a escondidas: cada equipo guarda un sello de los suyos al empezar, y al final se revisa que calcen.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot o por enlace",
        con: ["bot", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: ["Acomodar: arrastra cada barco; con un clic gira", "Con el teclado: Tab elige el barco, las flechas lo mueven y Enter lo gira", "Disparar: clic en el mar grande, o flechas y Enter"],
            tactil: ["Acomodar: arrastra cada barco; con un toque gira", "Disparar: toca una casilla del mar grande"],
        },
        creditos: [],
        tam: [1240, 800],
    },
    {
        slug: "la-feria",
        nombre: "La Feria",
        resumen: "Suelta fruta en el cajón: dos iguales se hacen una más grande. Y véndesela a los caseros antes de que rebalse.",
        descripcion: "Un puesto de feria, un cajón y once frutas, de la uva a la sandía. Cuando dos iguales se tocan se juntan en la que "
            + "sigue, y una buena caída arma cadenas que multiplican los puntos. Lo distinto son los caseros: cada uno pide frutas y se "
            + "aburre si demoras. Si se las entregas, pagan bien y despejan el cajón; si las guardas, puedes armar algo más grande. "
            + "No hay reloj, puedes dejarlo a medias y seguir después, y el cajón del día es igual para todo el mundo.",
        tipo: "propio",
        solitario: true,
        detalle: "A solas, con un cajón del día",
        con: ["solo"],
        genero: "Rompecabezas de física",
        controles: {
            pc: ["Apuntar: mueve el mouse, o flechas", "Soltar: clic, Espacio o Enter", "Entregar a un casero: clic en su pedido, o 1 y 2"],
            tactil: ["Apuntar: arrastra el dedo", "Soltar: levanta el dedo", "Entregar a un casero: toca su pedido"],
        },
        creditos: [],
        tam: [1180, 780],
    },
    {
        slug: "turno-de-noche",
        nombre: "Turno de noche",
        resumen: "Cuidas un servidor de noche y suena el teléfono: ocho fallas para resolver, con una guía que explica cada comando.",
        descripcion: "Quedaste a cargo del servidor de un aula virtual. En cada llamado alguien cuenta qué le pasa, tú ves lo mismo que ve "
            + "esa persona y averiguas qué falló: una guía borrada, un disco lleno, un certificado vencido, una impresora que imprime sola "
            + "a las tres de la mañana. Con guía no hace falta saber nada de consolas: eliges qué hacer y se explica qué significa cada "
            + "comando y qué contestó. Por tu cuenta los escribes, con pistas. Al final de cada caso se cuenta qué había pasado y cómo se "
            + "previene. Todo ocurre en la página: no hay ningún servidor real detrás.",
        tipo: "propio",
        solitario: true,
        detalle: "Ocho casos, con guía o por tu cuenta",
        con: ["solo"],
        genero: "Consola",
        controles: {
            pc: ["Con guía: elige una de las tres opciones", "Por tu cuenta: escribe un comando y Enter", "Completar: Tab", "Repetir: flecha arriba", "Limpiar: Ctrl + L"],
            tactil: ["Con guía: toca una de las tres opciones", "Por tu cuenta: arma el comando con los que propone la consola"],
        },
        creditos: [],
        tam: [1180, 760],
    },
    {
        slug: "comuna",
        nombre: "Comuna",
        resumen: "Una silueta, seis intentos: ¿qué comuna de Chile es? Cada respuesta dice a cuántos kilómetros quedaste y hacia dónde.",
        descripcion: "Cada día aparece la forma de una de las 345 comunas del país, la misma para todo el mundo. Escribes la que crees que es "
            + "y el juego responde con la distancia y una flecha hacia la correcta; al tercer intento te dice la región. Cuando terminas, la "
            + "pieza calza en el mapa y se guarda tu racha. Si quedaste con ganas, puedes seguir con las más pobladas o con todas. "
            + "Las siluetas salen de los límites oficiales simplificados.",
        tipo: "propio",
        solitario: true,
        detalle: "Una nueva cada día",
        con: ["solo"],
        genero: "Geografía",
        controles: {
            pc: ["Buscar: escribe el nombre, sin preocuparte de las tildes", "Elegir: flechas y Enter, o un clic"],
            tactil: ["Buscar: escribe las primeras letras", "Elegir: toca la comuna en la lista"],
        },
        creditos: [{ proyecto: "chilemapas (siluetas de las comunas)", licencia: "Apache-2.0", sitio: "https://github.com/pachadotdev/chilemapas" }],
        tam: [1120, 760],
    },
    {
        slug: "antes-o-despues",
        nombre: "Antes o después",
        resumen: "Te muestro un hecho sin fecha y tocas el lugar de la línea de tiempo donde va. Ocho por partida, y puedes retar a alguien con los mismos.",
        descripcion: "¿Qué fue primero, el Metro de Santiago o el código de barras? Parte una línea de tiempo con un solo hecho y van llegando ocho más, sin fecha. "
            + "Tocas el lugar donde crees que va cada uno; si era otro, se desliza hasta el suyo y te dice el año. La del día es la misma para todo el mundo. "
            + "En las otras partidas, al terminar puedes mandar un enlace: quien lo abre juega los mismos ocho hechos y ve quién ganó, sin crear cuenta. "
            + "Cada fecha se revisó en dos fuentes y al final enlaza a su artículo.",
        tipo: "propio",
        solitario: true,
        detalle: "Una nueva cada día",
        con: ["solo"],
        genero: "Historia",
        controles: {
            pc: ["Poner la carta: clic en el lugar de la línea", "Con el teclado: flechas para elegir el lugar y Enter para ponerla"],
            tactil: ["Poner la carta: toca el lugar de la línea"],
        },
        creditos: [{ proyecto: "Wikipedia en español (fechas y artículos)", licencia: "CC BY-SA 4.0", sitio: "https://es.wikipedia.org" }],
        tam: [1080, 860],
    },
    {
        slug: "cinco-letras",
        nombre: "Cinco letras",
        resumen: "Adivina la palabra en seis intentos: cada letra te dice si está y si va en ese lugar. Una del día, y otra tanda solo con palabras chilenas.",
        descripcion: "Una palabra de cinco letras y seis intentos. En cada uno, las letras se dan vuelta y te dicen si están, si van en ese lugar o si no aparecen. La del día es la misma para todo el mundo y suma a tu racha; después puedes seguir con las que quieras. En la tanda chilena salen palabras de aquí, como cahuín o piola, con su significado al terminar. Las tildes no cuentan y la ñ es otra letra. Acepta más de ocho mil palabras del diccionario de Chile.",
        tipo: "propio",
        solitario: true,
        detalle: "Una del día y las que quieras",
        con: ["solo"],
        genero: "Palabras",
        controles: {
            pc: ["Escribir: el teclado", "Probar la palabra: Enter", "Borrar: Retroceso"],
            tactil: ["Escribir: el teclado de la pantalla", "Probar la palabra: el botón Probar"],
        },
        creditos: [{ proyecto: "RLA-ES (diccionario de español de Chile)", licencia: "LGPL-3, GPL-3 o MPL-1.1", sitio: "https://github.com/sbosio/rla-es" }],
        tam: [1040, 800],
    },
    {
        slug: "pichanga",
        nombre: "Pichanga",
        resumen: "Fútbol de calle, dos contra dos: contra el bot, de a dos en el mismo equipo o con amigos por enlace. Y cuidado cuando gritan «¡auto!».",
        descripcion: "Un partido de barrio visto desde arriba, a dos minutos o cinco goles. Mantén el botón para cargar el tiro, "
            + "pica para robar el balón y pásasela a tu compañero. Cada tanto un colectivo cruza la cancha y hay que dejarlo pasar. "
            + "Si termina empatado, el que hace el gol gana. Puedes jugar contra el bot en tres niveles, de a dos en el mismo "
            + "computador o teléfono, o crear una sala y mandar el enlace: caben hasta cuatro y nadie necesita cuenta.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Deporte arcade",
        controles: {
            pc: ["Moverse: W A S D o flechas", "Patear: mantén y suelta Espacio o Enter", "Picar: E, M o punto", "Pausa: P", "De a dos: una persona con W A S D, Espacio y E; la otra con flechas, Enter y M", "Mando: palanca, A para patear y B para picar"],
            tactil: ["Moverse: arrastra el pulgar izquierdo", "Patear: mantén y suelta el botón grande", "Picar: el botón chico", "De a dos: cada quien en su mitad; al soltar, patea"],
        },
        creditos: [],
        tam: [1240, 720],
    },
    {
        slug: "volantines",
        nombre: "Volantines",
        resumen: "Comisión de volantines con un solo botón: cruza tu hilo con el de los demás, sigue recogiendo y córtalos antes de que te corten.",
        descripcion: "Suelto, tu volantín da vueltas; mantén apretado y sale disparado hacia donde apunta. Cuando dos hilos se cruzan se "
            + "lijan, y corta el que está recogiendo. Un hilo es más débil cerca de su volantín, así que conviene pasar por arriba. Cada "
            + "ola trae más rivales y otro viento; cortar seguido multiplica los puntos, y los cortados se pueden pillar en el aire. "
            + "También se juega de a dos en el mismo computador o teléfono, a cinco cortes.",
        tipo: "propio",
        multijugador: true,
        detalle: "A solas por olas, o de a dos",
        con: ["bot", "duo"],
        genero: "Arcade",
        controles: {
            pc: ["Recoger hilo: mantén Espacio o el botón del mouse", "Pausa: P", "De a dos: una persona con A, la otra con L"],
            tactil: ["Recoger hilo: mantén el dedo en el cielo", "De a dos: cada quien en su mitad"],
        },
        creditos: [],
        tam: [1180, 740],
    },
    {
        slug: "empalme",
        nombre: "Empalme",
        resumen: "Una esquina en 3D, una chispa y volantines con hilo de cobre: dos cosas se conectan solo si, desde donde miras, se tocan.",
        descripcion: "La esquina de la portada se quedó sin luz. La chispa pasa de un objeto a otro únicamente cuando los ves juntos: "
            + "gira la maqueta hasta que el farol toque un volantín, suelta y el cobre queda tendido entre los dos. Hay que encontrar el "
            + "camino hasta el letrero de la florería antes de que se acabe la energía, y en difícil pasando por un punto obligado. "
            + "Los niveles se arman en tu navegador y siempre tienen solución; el del día es el mismo para todos. Es una idea original de "
            + "este sitio, hecha con la misma maqueta 3D de la portada.",
        tipo: "propio",
        solitario: true,
        detalle: "Tres niveles y uno del día",
        con: ["solo"],
        genero: "Rompecabezas de perspectiva",
        controles: {
            pc: ["Girar la esquina: arrastrar, o flechas (con Mayús, más rápido)", "Unir dos puntos que se tocan: soltar, o Enter", "Deshacer: Z", "Pista: P"],
            tactil: ["Girar la esquina: desliza el dedo", "Unir dos puntos que se tocan: levanta el dedo"],
        },
        creditos: [],
        tam: [1180, 760],
    },
    {
        slug: "colectivo",
        nombre: "¿Me deja en la esquina?",
        resumen: "Dos colectivos y dos pasajeros que van en el auto equivocado: júntalos en un paradero, se cambian y los llevas a tiempo.",
        descripcion: "Cada colectivo anda solo por su línea, y lleva a alguien que va a un lugar donde solo llega el otro. En cada turno "
            + "mueves los dos, primero el 1 y después el 2. Si terminan un turno en el mismo paradero con flechas, los pasajeros se "
            + "cambian de auto y ya puedes llevar a cada uno. A veces hay que esperar o dar la vuelta porque hay una calle cerrada. No "
            + "hay reloj. Parte por tres lecciones cortas; después hay tres niveles, que siempre tienen solución, y uno del día, igual para todos.",
        tipo: "propio",
        solitario: true,
        detalle: "Tres lecciones, tres niveles y uno del día",
        con: ["solo"],
        genero: "Rompecabezas por turnos",
        controles: {
            pc: ["Mover el que toca: clic en un lugar vecino, o flechas", "Esperar un turno: clic donde está, o Espacio", "Deshacer: Z", "Pista: P"],
            tactil: ["Mover el que toca: toca un lugar vecino", "Esperar un turno: toca donde está"],
        },
        creditos: [],
        tam: [1180, 760],
    },
    {
        slug: "gato",
        nombre: "Gato",
        resumen: "Tres en línea, en el clásico o en «Infinito», donde cada quien tiene solo tres fichas.",
        descripcion: "El gato de siempre, contra alguien en el mismo equipo, con un amigo por enlace o contra un bot con tres niveles: "
            + "fácil, medio e imbatible, que en el clásico no pierde nunca. "
            + "En «Infinito» cada uno tiene como máximo tres fichas: al poner la cuarta desaparece la más antigua, que se ve "
            + "atenuada desde antes para que puedas planear. Si la misma posición se repite tres veces, es empate.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: ["Jugar: clic en una casilla", "Moverse por el tablero: flechas", "Poner tu X: Enter o Espacio"],
            tactil: ["Jugar: toca una casilla"],
        },
        creditos: [],
        tam: [900, 620],
    },
    {
        slug: "cuatro-en-linea",
        nombre: "Cuatro en línea",
        resumen: "Suelta fichas por columnas y junta cuatro antes que tu rival: en fila, en columna o en diagonal.",
        descripcion: "Cuatro en línea de a dos, por enlace o contra un bot que piensa por adelantado: "
            + "fácil mira dos jugadas y a veces se equivoca, medio "
            + "mira seis y difícil se toma hasta un segundo y medio por jugada. Las fichas caen por la columna que elijas; gana "
            + "quien junte cuatro seguidas en horizontal, vertical o diagonal.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: ["Soltar una ficha: clic en una columna", "Elegir columna: flechas izquierda y derecha", "Soltar: Enter o Espacio"],
            tactil: ["Soltar una ficha: toca una columna"],
        },
        creditos: [],
        tam: [900, 640],
    },
    {
        slug: "ajedrez",
        nombre: "Ajedrez",
        resumen: "Ajedrez contra Stockfish, de principiante a maestro, con pistas y deshacer, o contra alguien que conozcas.",
        descripcion: "Una partida de ajedrez con alguien en el mismo equipo, con un amigo por enlace o contra Stockfish, "
            + "uno de los motores más fuertes que existen, que aquí corre en tu "
            + "navegador. Tiene cinco niveles: Principiante y Aficionado eligen entre varias jugadas y a veces dejan piezas sin "
            + "defender; Club, Experto y Maestro juegan con la fuerza de un jugador de 1500, 2000 y 2500 puntos Elo. La pista "
            + "analiza la posición durante un segundo y marca la mejor jugada; deshacer retrocede tu última jugada y la del bot.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: [
                "Mover: arrastra la pieza, o haz clic en ella y luego en la casilla",
                "Moverse por el tablero: flechas",
                "Elegir y mover: Enter o Espacio",
                "Cancelar: Esc",
            ],
            tactil: ["Mover: toca la pieza y luego la casilla, o arrástrala"],
        },
        creditos: [
            {
                proyecto: "Stockfish 19.0.2 (stockfish.js)",
                licencia: "GPL-3",
                sitio: "https://github.com/nmrugg/stockfish.js",
                extras: [
                    { texto: "texto de la licencia", href: `${STOCKFISH}/COPYING.txt` },
                    { texto: "código fuente de esta versión", href: `${STOCKFISH}/fuentes/stockfish.js-${VERSION_STOCKFISH}.tar.gz` },
                ],
            },
            { proyecto: "chess.js", licencia: "BSD-2", sitio: "https://github.com/jhlywa/chess.js" },
            // Las piezas de src/modules/juegos/ajedrez/piezas.ts.
            { proyecto: "Piezas cburnett (Colin M. L. Burnett)", licencia: "CC BY-SA 3.0", sitio: "https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces" },
        ],
        tam: [980, 700],
    },
    {
        slug: "buscaminas",
        nombre: "Buscaminas",
        resumen: "Despeja el campo sin pisar ninguna mina: el primer toque nunca explota y nunca hace falta adivinar.",
        descripcion: "El buscaminas clásico en tres niveles: principiante (9 × 9, 10 minas), intermedio (16 × 16, 40) y experto "
            + "(16 × 30, 99; en el celular va en vertical). Cada tablero se sortea después de tu primer toque y se revisa con un "
            + "resolvedor lógico antes de dártelo: siempre se puede despejar razonando, sin jugarse una casilla al azar. Guarda "
            + "tus mejores tiempos por nivel en tu equipo.",
        tipo: "propio",
        solitario: true,
        detalle: "Tres niveles, sin adivinar",
        con: ["solo"],
        genero: "Juego de lógica",
        controles: {
            pc: ["Abrir: clic", "Bandera: clic derecho o F", "Abrir las vecinas de un número: clic en el número", "Moverse por el tablero: flechas; abrir con Enter"],
            tactil: ["Abrir: toca", "Bandera: toque largo, o el modo «Poner bandera»"],
        },
        creditos: [],
        tam: [1100, 760],
    },
    {
        slug: "sudoku",
        nombre: "Sudoku",
        resumen: "Sudokus con una sola solución, en tres niveles medidos por técnica, y uno del día igual para todos.",
        descripcion: "Cada sudoku se genera en tu navegador con una sola solución y se mide como lo resolvería una persona: fácil "
            + "sale con únicos, medio pide pares y bloqueos entre caja y línea, y difícil, técnicas como el X-wing o el XY-wing; "
            + "nunca hace falta probar al azar. El Sudoku del día es el mismo para todos el mismo día de Chile. Tiene notas, "
            + "deshacer, aviso de cifras repetidas y tus mejores tiempos.",
        tipo: "propio",
        solitario: true,
        detalle: "Tres niveles y uno del día",
        con: ["solo"],
        genero: "Juego de lógica",
        controles: {
            pc: ["Elegir casilla: clic o flechas", "Poner una cifra: 1 a 9", "Borrar: 0 o Supr", "Notas: N, o Mayús y la cifra", "Deshacer: Ctrl + Z"],
            tactil: ["Poner una cifra: toca la casilla y luego la cifra", "Notas: el botón «Notas»"],
        },
        creditos: [],
        tam: [1040, 760],
    },
    {
        slug: "damas",
        nombre: "Damas",
        resumen: "Damas con las reglas de aquí: dama voladora y comer es obligatorio, siempre la jugada que más come.",
        descripcion: "Las damas de 8 × 8 con 12 piezas por lado y las reglas habituales en Chile y Latinoamérica: el peón avanza y "
            + "come solo hacia adelante, la dama vuela (se mueve y come a cualquier distancia en diagonal), comer es obligatorio y "
            + "hay que tomar la secuencia que más piezas come. Se juega de a dos, por enlace o contra el bot, "
            + "que piensa por adelantado con tres niveles; fácil se equivoca a "
            + "veces y difícil se toma hasta un segundo y medio por jugada.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: ["Mover: clic en tu pieza y luego en la casilla final", "Moverse por el tablero: flechas", "Elegir y mover: Enter o Espacio", "Cancelar: Esc"],
            tactil: ["Mover: toca tu pieza y luego la casilla final"],
        },
        creditos: [],
        tam: [980, 700],
    },
    {
        slug: "reversi",
        nombre: "Reversi",
        resumen: "Encierra fichas de tu rival para darlas vuelta; gana quien termina con más.",
        descripcion: "Reversi de 8 × 8 con las reglas de siempre: se juega donde la ficha nueva encierre en línea recta fichas "
            + "del rival, que se dan vuelta; quien no puede jugar pasa, y al final gana quien tiene más fichas. Los puntos marcan "
            + "dónde se puede jugar. Se juega de a dos, por enlace o contra un bot que "
            + "valora las esquinas y la movilidad, y en difícil calcula el final exacto cuando "
            + "quedan pocas casillas libres.",
        tipo: "propio",
        multijugador: true,
        detalle: "Contra el bot, de a dos o por enlace",
        con: ["bot", "duo", "linea"],
        genero: "Juego de tablero",
        controles: {
            pc: ["Jugar: clic en una casilla con punto", "Moverse por el tablero: flechas", "Jugar en la casilla elegida: Enter o Espacio"],
            tactil: ["Jugar: toca una casilla con punto"],
        },
        creditos: [],
        tam: [980, 700],
    },
    {
        slug: "hypersomnia",
        nombre: "Hypersomnia",
        resumen: "Disparos vistos desde arriba, en rondas cortas contra bots o contra otras personas en línea.",
        descripcion: "Hypersomnia es un juego libre de disparos visto desde arriba: dos bandos, una bomba que plantar o desactivar y "
            + "rondas cortas en mapas hechos por su comunidad. Se juega como invitado, sin cuenta, en servidores en línea donde los "
            + "bots completan los equipos. Lo hace un equipo independiente con código abierto; aquí se carga desde su sitio oficial.",
        tipo: "incrustado",
        detalle: "En línea, con bots y otras personas",
        con: ["bot", "linea"],
        genero: "Disparos visto desde arriba",
        controles: {
            pc: ["Moverse: W A S D", "Apuntar y disparar: mouse y clic", "Comprar armas: T", "Menú y pausa: Esc"],
            tactil: [],
        },
        creditos: [{ proyecto: "Hypersomnia", licencia: "AGPL-3.0", sitio: "https://github.com/TeamHypersomnia/Hypersomnia" }],
        url: `${ORIGEN_HYPERSOMNIA}/`,
        pesoMB: 32,
        tam: [1600, 960],
    },
];

/** «a, b y c». */
export const enumerar = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

export function juegoPorSlug(slug: string): Juego | undefined {
    return JUEGOS.find((j) => j.slug === slug);
}
