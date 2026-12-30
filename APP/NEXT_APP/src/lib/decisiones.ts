/**
 * Decisiones del sitio con lo que se comparó, lo que se midió y lo que costó (/decisiones y tres en la portada).
 * Solo entra lo que tiene una medición o un commit detrás. Como en fallas.ts: nada de clientes ni de con qué equipos o dónde
 * corre el sitio.
 */
export interface Opcion { nombre: string; que: string; elegida?: true }
/** Una franja repartida: cada tramo con su valor. `fuerte` es el tramo del que habla la decisión. */
export interface Franja { de: string; unidad: string; tramos: { valor: number; texto: string; fuerte?: true }[] }
export interface Enlace { texto: string; href: string }
export interface Decision {
    id: string; fecha: string; pregunta: string;
    /** Lo que se decidió y con qué dato, en una línea: lo que se lee sin abrir y en la portada. */
    respuesta: string;
    contexto?: string; franja?: Franja; opciones: Opcion[]; costo?: string; cambiaria?: string; ver: Enlace[]; comprobar?: string;
}

export const RUTA_DECISIONES = "/decisiones";
const commit = (id: string): Enlace => ({ texto: "El cambio en GitHub", href: `https://github.com/TeguiHD/Portafolio/commit/${id}` });

export const DECISIONES: Decision[] = [
    {
        id: "no-pasaron", fecha: "2026-12-28", pregunta: "¿Qué no llegó a su meta?",
        respuesta: "Cuatro ideas que no se ofrecen aquí. La meta de cada una estaba escrita desde antes de medirla.",
        opciones: [
            { nombre: "Un mapa de manifestaciones en vivo", que: "Pedía 90 % de avisos ciertos y dio 68. La prensa cuenta en presente lo que pasó ayer." },
            { nombre: "Decir hacia dónde avanza un incendio", que: "Pedía acertar el 70 % de lo que se quema en tres horas y dio 66. En el de Viña del Mar de 2024, 44." },
            { nombre: "Qué ríos quedan debajo de cada relave", que: "Pedía coincidir con los documentos el 95 % de las veces y dio 87." },
            { nombre: "Una voz para quien la perdió, leyendo sus propios labios", que: "Con frases repetidas igual acertaba casi siempre. Dichas con otra emoción, 61 %." },
        ],
        ver: [{ texto: "El estudio de los relaves", href: "/investigacion/relaves" }],
    },
    {
        id: "examen-a-ciegas", fecha: "2026-12-25", pregunta: "¿Cuándo está lista una IA que lee contratos?",
        respuesta: "Cuando pasa un examen que no conoce: en el primero, el 96 % de acierto bajó a 48.",
        contexto: "Letra chica marca las cláusulas que chocan con la ley chilena.",
        opciones: [
            { nombre: "Publicarla con ese 96 %", que: "Solo decía cuánto se parecían mis pruebas a mis ejemplos." },
            { nombre: "Probarla con contratos que no había visto", que: "Bajó a 48 %, y la rehíce hasta que acertó en la mayoría.", elegida: true },
        ],
        franja: { de: "De 74 cláusulas malas, hoy:", unidad: "", tramos: [{ valor: 50, texto: "marcadas", fuerte: true }, { valor: 15, texto: "con la ley al lado" }, { valor: 9, texto: "se le pasan" }] },
        costo: "La página dice que se le pasan 9, y nunca que una cláusula es ilegal: dice cuál leer con calma.",
        cambiaria: "Que otra versión la supere en ese mismo examen, que sigo sin mirar.",
        ver: [{ texto: "Letra chica", href: "/ia/letra-chica" }],
    },
    {
        id: "lo-que-saque", fecha: "2026-12-25", pregunta: "¿Qué saqué después de hacerlo?",
        respuesta: "Un bus, una capa de partículas y un glosario que solo servía con una ley.",
        opciones: [
            { nombre: "Un bus que cruzaba el pie de página", que: "Se movía sin decir nada. Ahora hay una cordillera con el sol a la hora de Santiago." },
            { nombre: "Una capa de partículas sobre todo el sitio", que: "Costó varios días y quitaba atención a los textos." },
            { nombre: "Un glosario para buscar en leyes con palabras comunes", que: "Solo funcionaba en la ley con que lo escribí." },
        ],
        ver: [{ texto: "El cambio del pie en GitHub", href: "https://github.com/TeguiHD/Portafolio/commit/18563c16" }],
    },
    {
        id: "ia-en-tu-equipo", fecha: "2026-12-17", pregunta: "¿La IA en un servidor o en el equipo de cada persona?",
        respuesta: "En el equipo de cada persona, aunque el modelo sea más chico.",
        opciones: [
            { nombre: "En un servidor", que: "Caben modelos más grandes, que aciertan más, pero los contratos y las fotos de otros pasan por mis manos." },
            { nombre: "En el navegador", que: "El archivo no sale del equipo de quien lo abre.", elegida: true },
        ],
        costo: "Hay que bajar el modelo la primera vez: 2 MB en Letra chica, 180 en Encuentra.",
        cambiaria: "Que algo útil no quepa en un teléfono. Pasó con Lápiz: ahí el dibujo sí se manda, y la página lo dice antes.",
        ver: [{ texto: "Los casos de IA", href: "/ia" }],
    },
    {
        id: "otro-lenguaje", fecha: "2026-12-08", pregunta: "¿Reescribir el servidor en Go o en Rust?",
        respuesta: "No: de los 600 ms que espera una visita nueva, el servidor usa 10 o menos.",
        franja: { de: "Unos 600 ms de espera:", unidad: "ms", tramos: [{ valor: 10, texto: "el servidor", fuerte: true }, { valor: 590, texto: "la red" }] },
        opciones: [
            { nombre: "Go", que: "La misma consulta bajó de 1,8 a 1,36 ms, con 89 líneas en vez de 42." },
            { nombre: "Rust", que: "Rinde en cálculos pesados, y había uno solo: el del Índice de la Web Chilena." },
            { nombre: "Seguir igual y arreglar ese cálculo", que: "Se hace una vez y se recuerda. La portada bajó de 9,5 a 6,6 ms, y el Índice, de 27 a 16.", elegida: true },
        ],
        costo: "Dependo de un solo programa base. Una vez esperé doce días a que corrigieran una versión que podía dejar páginas en blanco.",
        cambiaria: "Que un cálculo mío pase a ser lo que más demora una visita.",
        ver: [commit("8581804f")],
    },
    {
        id: "paginas-guardadas", fecha: "2026-12-08", pregunta: "¿Páginas más rápidas o más protegidas?",
        respuesta: "Las dos: cada visita recibe una copia guardada con una clave nueva.",
        contexto: "Cada página lleva una clave de un solo uso que impide correr programas de otros. Como cambia en cada visita, no se puede guardar tal cual.",
        opciones: [
            { nombre: "No guardar nada", que: "El primer dato llega en unos 265 ms, medido desde Chile." },
            { nombre: "Guardar y quitar la clave", que: "Lo más simple, y se pierde esa defensa." },
            { nombre: "Guardar una copia y ponerle una clave nueva al entregarla", que: "Unos 175 ms, sin perder nada.", elegida: true },
        ],
        costo: "Una pieza más que mantener.",
        cambiaria: "Que esa pieza se acerque a los 10 ms que puede usar por visita. La mitad de las veces usa 3.",
        ver: [commit("734d45c4")], comprobar: "curl -s -D- -o /dev/null https://devnico.cl | grep -o \"nonce-[^']*\" | head -1",
    },
    {
        id: "menos-dependencias", fecha: "2026-12-08", pregunta: "¿Cuánto código de otros conviene usar?",
        respuesta: "24 paquetes menos, y los avisos de seguridad pasaron de 25 a cero.",
        opciones: [
            { nombre: "Actualizar todo", que: "Arregla los avisos de hoy y deja la misma cantidad de puertas para los de mañana." },
            { nombre: "Sacar lo que se puede hacer sin ellos", que: "Una versión nueva espera siete días antes de entrar, por si viene alterada. Partí con tres.", elegida: true },
        ],
        costo: "Mantengo yo lo que hacían esos paquetes.",
        cambiaria: "Que mantener una pieza propia pida más tiempo que revisar la ajena.",
        ver: [commit("f5dfbfa2"), { ...commit("4cf4ede7"), texto: "De tres días a siete" }],
    },
];
/** Las tres de la portada. */
export const EN_PORTADA = ["examen-a-ciegas", "ia-en-tu-equipo", "menos-dependencias"].map((id) => DECISIONES.find((d) => d.id === id)!);
