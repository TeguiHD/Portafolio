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
    /** Lo que se decidió y con qué dato, en una línea: lo que se lee en la portada. */
    respuesta: string;
    contexto: string; franja?: Franja; opciones: Opcion[]; costo?: string; cambiaria?: string; ver: Enlace[]; comprobar?: string;
}

export const RUTA_DECISIONES = "/decisiones";
const commit = (id: string): Enlace => ({ texto: "El cambio en GitHub", href: `https://github.com/TeguiHD/Portafolio/commit/${id}` });

export const DECISIONES: Decision[] = [
    {
        id: "otro-lenguaje", fecha: "2026-12-08", pregunta: "¿Reescribir el servidor en Go o en Rust?",
        respuesta: "No: de los 600 ms que espera una visita nueva, el servidor usa 10 o menos.",
        contexto: "Los dos son más rápidos que TypeScript y quería el sitio más rápido posible. Antes de cambiar, medí en qué se va el tiempo de una visita nueva.",
        franja: { de: "Unos 600 ms de espera:", unidad: "ms", tramos: [{ valor: 10, texto: "el servidor", fuerte: true }, { valor: 590, texto: "la red" }] },
        opciones: [
            { nombre: "Go", que: "La misma consulta bajó de 1,8 a 1,36 ms, con 89 líneas en vez de 42 y los mismos datos escritos en dos lenguajes." },
            { nombre: "Rust", que: "Rinde en cálculos pesados. Al medir apareció uno solo, en el Índice de la Web Chilena." },
            { nombre: "Seguir igual y arreglar ese cálculo", que: "Ahora se hace una vez y se recuerda: la portada bajó de 9,5 a 6,6 ms y el Índice, de 27 a 16.", elegida: true },
        ],
        costo: "Dependo de un solo programa base. Cuando una versión suya podía dejar páginas en blanco, esperé doce días a que la corrigieran.",
        cambiaria: "Que un cálculo mío pase a ser lo que más demora una visita.",
        ver: [commit("8581804f")],
    },
    {
        id: "paginas-guardadas", fecha: "2026-12-08", pregunta: "¿Páginas más rápidas o más protegidas?",
        respuesta: "Las dos: cada visita recibe una copia guardada con una clave nueva.",
        contexto: "Cada página lleva una clave de un solo uso que impide correr programas inyectados por otros. Como cambia en cada visita, la página no se puede guardar tal cual cerca de quien la pide.",
        opciones: [
            { nombre: "No guardar nada", que: "El primer dato llega en unos 265 ms, medido desde Chile." },
            { nombre: "Guardar y quitar la clave", que: "Lo más simple, a cambio de perder esa defensa." },
            { nombre: "Guardar una copia y escribirle una clave nueva al entregarla", que: "Unos 175 ms, sin perder nada.", elegida: true },
        ],
        costo: "Una pieza más que mantener.",
        cambiaria: "Que esa pieza se acerque a los 10 ms de cálculo que puede usar por visita. La mitad de las veces usa 3.",
        ver: [commit("734d45c4")], comprobar: "curl -s -D- -o /dev/null https://devnico.cl | grep -o \"nonce-[^']*\" | head -1",
    },
    {
        id: "menos-dependencias", fecha: "2026-12-08", pregunta: "¿Cuánto código de otros conviene usar?",
        respuesta: "24 paquetes menos, y los avisos de seguridad pasaron de 25 a cero.",
        contexto: "Los paquetes que usaba el sitio sumaban 25 avisos de seguridad.",
        opciones: [
            { nombre: "Actualizar todo", que: "Arregla los avisos de hoy y deja la misma cantidad de puertas para los de mañana." },
            { nombre: "Sacar lo que se puede hacer sin ellos", que: "Salieron 24 y no quedó ningún aviso. Una versión nueva espera tres días antes de entrar, por si viene alterada.", elegida: true },
        ],
        costo: "Mantengo yo lo que hacían esos paquetes.",
        cambiaria: "Que mantener una pieza propia pida más tiempo que revisar la ajena.",
        ver: [commit("f5dfbfa2")],
    },
    {
        id: "ia-en-tu-equipo", fecha: "2026-12-17", pregunta: "¿La IA en un servidor o en el equipo de cada persona?",
        respuesta: "En el equipo de cada persona, aunque el modelo sea más chico.",
        contexto: "Los casos de IA reciben contratos, grabaciones y fotos.",
        opciones: [
            { nombre: "En un servidor", que: "Caben modelos más grandes, que aciertan más. A cambio, los archivos de otras personas pasan por mis manos." },
            { nombre: "En el navegador", que: "El archivo no sale del equipo de quien lo abre.", elegida: true },
        ],
        costo: "La primera vez hay que bajar el modelo: 2 MB en Letra chica, 180 en Encuentra.",
        cambiaria: "Que algo útil no quepa en un teléfono. Pasó con Lápiz: ahí el dibujo sí se manda, y la página lo dice antes.",
        ver: [{ texto: "Los casos de IA", href: "/ia" }],
    },
    {
        id: "examen-a-ciegas", fecha: "2026-12-25", pregunta: "¿Cuándo está lista una IA que lee contratos?",
        respuesta: "Cuando pasa un examen que no conoce: en el primero, el 96 % de acierto bajó a 48.",
        contexto: "Letra chica marca las cláusulas que chocan con la ley chilena. Con mis propios ejemplos acertaba el 96 %.",
        opciones: [
            { nombre: "Publicarla con ese 96 %", que: "Solo decía cuánto se parecían mis pruebas a mis ejemplos." },
            { nombre: "Probarla con contratos que no había visto", que: "Bajó a 48 %. La rehíce hasta que acertó en la mayoría.", elegida: true },
        ],
        franja: { de: "De 74 cláusulas malas, hoy:", unidad: "", tramos: [{ valor: 50, texto: "marcadas", fuerte: true }, { valor: 15, texto: "con la ley al lado" }, { valor: 9, texto: "se le pasan" }] },
        costo: "La página dice que se le pasan 9 y nunca dice que una cláusula es ilegal: dice cuál leer con calma.",
        cambiaria: "Que otra versión la supere en ese mismo examen, que sigo sin mirar.",
        ver: [{ texto: "Letra chica", href: "/ia/letra-chica" }],
    },
    {
        id: "lo-que-saque", fecha: "2026-12-25", pregunta: "¿Qué saqué después de hacerlo?",
        respuesta: "Un bus, una capa de partículas y un glosario que solo servía con una ley.",
        contexto: "Con IA, agregar cuesta poco. Por eso reviso qué sobra.",
        opciones: [
            { nombre: "Un bus que cruzaba el pie de página", que: "Se movía sin decir nada. Ahora hay una cordillera con el sol a la hora de Santiago." },
            { nombre: "Una capa de partículas sobre todo el sitio", que: "Costó varios días y quitaba atención a los textos." },
            { nombre: "Un glosario para buscar en leyes con palabras comunes", que: "Solo funcionaba en la ley con que lo escribí." },
        ],
        ver: [{ texto: "El cambio del pie en GitHub", href: "https://github.com/TeguiHD/Portafolio/commit/18563c16" }],
    },
];
/** Las tres de la portada. */
export const EN_PORTADA = ["examen-a-ciegas", "otro-lenguaje", "paginas-guardadas"].map((id) => DECISIONES.find((d) => d.id === id)!);
