/**
 * Qué hacer, con las palabras de SENAPRED. Primero la orden, en menos de 15 palabras; el detalle, al tocar. No dice que un lugar no tenga
 * peligro, no predice y no traza caminos por fuego, barro ni volcán: ahí la salida la define la autoridad en el lugar.
 * El respaldo de cada frase está en `fuente`. Si SENAPRED cambia su página, se cambia aquí y se corre `REVISADO`, que es el día en que se leyeron.
 */
export interface Orden { id: string; /** Lo que la persona ve, oye o siente. */ si: string; orden: string; puntos: { t: string; /** Lo que no hay que hacer. */ no?: true }[]; ultimo?: string; fuente: { n: string; url: string } }

export const REVISADO = "2026-12-28";
export const MANDA = "Si Carabineros, Bomberos, la Armada o tu municipalidad te dicen otra cosa, hazles caso.";
export const ORDENES: Orden[] = [
    {
        id: "tsunami", si: "Tembló fuerte y estás en la costa", orden: "Sube ahora, a pie. No esperes un aviso.",
        puntos: [
            { t: "Vale si costó mantenerse en pie, si duró más de 30 segundos o si el mar se retira." },
            { t: "Toma una calle que se aleje derecho del mar y suba. Si ves una vía de evacuación señalizada, síguela." },
            { t: "Deja el auto y no cruces ríos ni esteros.", no: true },
            { t: "No vuelvas hasta que la autoridad lo diga. El peligro puede durar horas.", no: true },
        ],
        ultimo: "Si no alcanzas a subir: lo más alto de un edificio de ocho pisos o más.",
        fuente: { n: "SENAPRED, tsunami", url: "https://senapred.cl/tsunami/" },
    },
    {
        id: "incendio", si: "Hay fuego, brasas o humo denso cerca", orden: "Sal ahora, aunque no te llegue un mensaje.",
        puntos: [
            { t: "Aléjate del fuego, del humo y de la vegetación densa. Ve donde indiquen Carabineros, Bomberos o la municipalidad." },
            { t: "En la ciudad, a pie si puedes. En el campo, en auto solo si hace falta y el camino está transitable." },
            { t: "Si alguien no puede caminar, el auto puede ser necesario. Salgan antes que el resto." },
            { t: "No entres a quebradas ni a pasajes sin salida.", no: true },
            { t: "Ya afuera, llama al 132. Si no contestan, al 130. No supongas que otro ya avisó." },
        ],
        ultimo: "Si ya no puedes salir: un lugar amplio, abierto y con poca vegetación. Llama al 132 y di dónde estás.",
        fuente: { n: "SENAPRED, evacuación ante incendios", url: "https://senapred.cl/evacuacion-ante-incendios-forestales/" },
    },
    {
        id: "aluvion", si: "La quebrada suena o el río cambia de golpe", orden: "Sal de la quebrada ahora.",
        puntos: [
            { t: "Las señales: agua turbia, un ruido como de muchos camiones o un caudal que sube o baja de repente." },
            { t: "Ve al punto de encuentro de tu municipalidad. Si no hay, aléjate de ríos, esteros y quebradas." },
            { t: "No cruces puentes, badenes ni barro.", no: true },
        ],
        ultimo: "Si ya viene: sube al piso más alto o al techo.",
        fuente: { n: "SENAPRED, aluviones", url: "https://senapred.cl/aluviones/" },
    },
    {
        id: "volcan", si: "Un volcán está en erupción", orden: "Con orden de evacuar, sal al punto que te indiquen.",
        puntos: [
            { t: "Si cae ceniza y no hay orden: quédate adentro, con todo cerrado." },
            { t: "Si vas manejando con ceniza, quédate en el auto con las luces encendidas." },
            { t: "Aléjate de los valles y no cruces ríos ni quebradas: puede bajar barro volcánico, también con lluvia.", no: true },
        ],
        fuente: { n: "SENAPRED, erupciones", url: "https://senapred.cl/erupciones-volcanicas/" },
    },
    {
        id: "humo", si: "Hay humo, sin fuego cerca", orden: "Quédate adentro y cierra todo.",
        puntos: [
            { t: "Si tienes que salir, usa mascarilla N95 o KN95." },
            { t: "Si te cuesta respirar, ve a urgencias o llama al 131." },
            { t: "No prendas velas ni inciensos, y no fumes.", no: true },
        ],
        fuente: { n: "SENAPRED, humo", url: "https://senapred.cl/humo-de-incendio-forestal/" },
    },
];

/** Los que contestan en todo Chile y tienen una fuente oficial. 911 y 112 no la tienen: no van. */
export const TELEFONOS = [
    { n: "131", quien: "Ambulancia", que: "SAMU" },
    { n: "132", quien: "Bomberos", que: "incendios y rescates" },
    { n: "133", quien: "Carabineros", que: "" },
    { n: "130", quien: "CONAF", que: "incendios forestales" },
    { n: "137", quien: "Armada", que: "emergencias en el mar" },
] as const;

/** Para mujeres que viven violencia o la ven: de 8:00 a medianoche, todos los días (https://www.sernameg.gob.cl/ y https://minmujeryeg.gob.cl/?page_id=3361, leídas el 30-12-2026). */
export const ORIENTACION_VIOLENCIA = "1455";

/** Dónde se informa si hay una alerta. No existe una fuente abierta que la página pueda leer: se enlaza y no se afirma nada. */
export const AVISOS = [
    { n: "SENAPRED", que: "alertas y evacuaciones", url: "https://senapred.cl/" },
    { n: "SHOA", que: "tsunami", url: "https://www.snamchile.cl/" },
    { n: "Centro Sismológico Nacional", que: "sismos", url: "https://www.sismologia.cl/" },
] as const;

/** Palabras que esta página no puede usar: prometen algo que nadie puede asegurar. La cita literal de un nombre oficial es la única salida. */
export const PROHIBIDAS = /\bsegur[oa]s?\b|a salvo|sin peligro|despejad[oa]|\balcanzas a (?:llegar|salir)\b|sin alertas?|el fuego va hacia/i;
