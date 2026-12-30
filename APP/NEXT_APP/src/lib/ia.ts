/**
 * Los casos de IA del sitio: corren en el navegador de quien los usa, con su micrófono, su archivo o su cámara. Lo que
 * sale de un caso solo se guarda si la persona lo pide, y en su propio navegador (src/modules/ia/guardado). Lo que bajan lo publica scripts/modelos-ia.mjs en public/ia/ (desde el propio sitio, sin CDN de afuera).
 * Diseño: docs/superpowers/specs/2026-12-17-casos-ia-design.md.
 */
export type SlugIA = "subtitula" | "letra-chica" | "angulo" | "subraya" | "traduce" | "trino" | "sin-manos" | "colorea" | "oido" | "limpia" | "encuentra" | "titere" | "recorta" | "boleta" | "cuenta" | "voz" | "lapiz" | "relieve" | "tararea";

export interface CasoIA {
    slug: SlugIA;
    nombre: string;
    /** Una línea: qué hace. */
    resumen: string;
    /** Un párrafo para su página. */
    descripcion: string;
    /** Cómo funciona, por pasos. */
    pasos: string[];
    /** Cuánto acertó en la prueba, con lo que se le pasó. Va bajo la herramienta. */
    medido?: string;
    /** Qué sale del equipo y qué no. */
    privacidad: string[];
    creditos: { proyecto: string; licencia: string; sitio: string }[];
    /** Lo que baja al empezar, en MB (queda guardado para la próxima vez). */
    pesoMB: number;
    /** Con qué se usa, para las tarjetas («Micrófono o archivo») y los requisitos de sus datos estructurados. */
    entrada: string;
    /** El permiso del navegador que pide, si pide uno (la página lo concede solo a sí misma, ver src/proxy.ts). */
    permiso?: "microphone" | "camera";
}

/** Las versiones publicadas: las rutas llevan la versión y se guardan en caché para siempre. */
export const RUTAS_IA = {
    workerVoz: "/ia/voz.worker.js?v=9d23bfd0",
    workerQuienes: "/ia/quienes.worker.js?v=955a0345",
    workerSubraya: "/ia/subraya.worker.js?v=f37ba819",
    workerAngulo: "/ia/angulo.worker.js?v=95e9cd3f",
    workerTraduce: "/ia/traduce.worker.js?v=7edc502a",
    workerTararea: "/ia/tararea.worker.js?v=8399d04c",
    workerRelieve: "/ia/relieve.worker.js?v=a5db75f7",
    workerRecorta: "/ia/recorta.worker.js?v=90b5cc13",
    workerBoleta: "/ia/boleta.worker.js?v=9731d912",
    workerCuenta: "/ia/cuenta.worker.js?v=355711b8",
    workerTrino: "/ia/trino.worker.js?v=280eebac",
    workerColorea: "/ia/colorea.worker.js?v=0b624ace",
    workerOido: "/ia/oido.worker.js?v=64e58b71",
    workerSubtitula: "/ia/subtitula.worker.js?v=1929e829",
    /** Los límites de uso del modelo de Subtitula, tal como los escribió quien lo publica. */
    licenciaSubtitula: "/ia/voz/asr4all-es-int8-1/LICENCIA.txt",
    workerLimpia: "/ia/limpia.worker.js?v=a41b3b77",
    workerLugar: "/ia/lugar.worker.js?v=f75a39d3",
    workerEncuentra: "/ia/encuentra.worker.js?v=fee46c38",
    encuentraTokenizador: "/ia/voz/siglip2-b32-256-7efccb8/tokenizer.json",
    /** Nombres comunes y registros por región de las especies de Trino (scripts/modelos/trino-datos.py). */
    trinoDatos: "/ia/tararea/birdnet-v3-chile-1/aves.json",
    voz: "/ia/voz/",
    mediapipe: "/ia/lapiz/mediapipe-0.10.35",
    manos: "/ia/lapiz/hand_landmarker-float16-1.task",
    cara: "/ia/lapiz/face_landmarker-float16-1.task",
    lapiz: "/ia/lapiz/",
    /** La lectura del dibujo: un Worker de Cloudflare con Workers AI (infra/ia-lapiz/). */
    leer: "/api/ia/leer",
} as const;

export const CASOS_IA: CasoIA[] = [
    {
        slug: "subtitula",
        nombre: "Subtitula",
        resumen: "Escribe en grande lo que se está hablando, mientras se habla: para seguir una clase, una reunión o un video sin oírlos bien.",
        descripcion: "Se deja el equipo sobre la mesa y lo que se dice aparece escrito, cerca de un segundo después. El modelo corre en el navegador: el audio no se graba ni "
            + "se envía. La letra se agranda para leer de lejos, cada pausa abre un párrafo y, al terminar, el texto se copia, se baja, se traduce o se le hacen preguntas.",
        pasos: [
            "Un modelo escucha de a trozos muy cortos, recuerda lo que venía oyendo y escribe las sílabas que faltan.",
            "Otro relee unas sílabas más atrás: pone mayúsculas, comas y puntos y corrige alguna palabra. Por eso lo último que aparece puede cambiar.",
            "Dos segundos sin que nadie hable cierran el párrafo.",
        ],
        privacidad: [
            "El audio no se graba ni sale de tu equipo. Lo escrito se pierde al cerrar la página, salvo que lo guardes.",
            "Se equivoca: en mis pruebas falló 5 de cada 100 palabras leídas en voz alta, 12 en una conversación y 21 con una sala simulada y el micrófono lejos. No lo probé con voces chilenas.",
            "Necesita un computador más o menos nuevo. Antes de empezar mide si el tuyo alcanza.",
        ],
        creditos: [
            { proyecto: "Asr4All en español, modificado: un solo tramo y en 8 bits", licencia: "uso restringido", sitio: "https://huggingface.co/futo-org/asr4all-m-es" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
            { proyecto: "Ejemplo: «El nogal», de Esopo, leída por Matías Whitney en LibriVox", licencia: "Dominio público", sitio: "https://archive.org/details/fabulas_esopo_06_librivox" },
        ],
        pesoMB: 90,
        entrada: "Micrófono o una pestaña",
        permiso: "microphone",
    },
    {
        slug: "letra-chica",
        nombre: "Letra chica",
        resumen: "Lee un contrato de trabajo, de arriendo o de un servicio y pone al lado de cada cláusula lo que dice la ley chilena.",
        descripcion: "Muchos contratos traen cláusulas que la ley no permite, o que solo se notan cuando ya hay un problema: horas de más, descuentos por cualquier motivo, "
            + "una garantía que no se devuelve, un cobro que se renueva solo. Aquí abres el contrato y ves esas frases marcadas, cada una con el artículo que "
            + "habla de eso, copiado tal como está escrito en Ley Chile. No decide por ti ni reemplaza a un abogado: te dice qué mirar y dónde preguntar gratis.",
        pasos: [
            "El contrato se separa en cláusulas y se reconoce de qué es: trabajo, arriendo de una vivienda o un servicio.",
            "Un modelo entrenado para esto con 2.776 cláusulas inventadas dice de qué habla cada una y si se parece a las que dan problemas. Las horas, los plazos y los montos los comparan reglas, no el modelo.",
            "Lo claro queda marcado. Cuando el tema está pero no es seguro que haya un problema, solo muestra la ley al lado para que compares.",
            "Los 24 contratos de la prueba, inventados, no los había visto. De sus 53 marcas, 3 estaban de más.",
        ],
        medido: "De 74 cláusulas malas en 24 contratos de prueba marcó 50, a 15 les puso la ley al lado y dejó pasar 9.",
        privacidad: [
            "El contrato no sale de tu equipo: se lee en tu navegador.",
            "Nada se guarda solo. Al cerrar la página se olvida, salvo lo que tú guardes en este navegador.",
            "No es asesoría legal. Puede pasar algo por alto, y hay excepciones que no conoce: por eso cada marca trae su artículo y dónde consultar.",
            "Un escaneo es una foto de la hoja: hay que sacarle el texto primero.",
        ],
        creditos: [
            { proyecto: "Código del Trabajo, en Ley Chile (Biblioteca del Congreso Nacional)", licencia: "Texto legal", sitio: "https://www.bcn.cl/leychile/navegar?idNorma=207436" },
            { proyecto: "Ley 18.101, sobre arriendo de predios urbanos", licencia: "Texto legal", sitio: "https://www.bcn.cl/leychile/navegar?idNorma=29526" },
            { proyecto: "Ley del Consumidor, texto refundido (DFL 3 de 2019)", licencia: "Texto legal", sitio: "https://www.bcn.cl/leychile/navegar?idNorma=1160403" },
            { proyecto: "PDF.js (Mozilla)", licencia: "Apache 2.0", sitio: "https://mozilla.github.io/pdf.js/" },
        ],
        pesoMB: 2,
        entrada: "PDF, Word o texto",
    },
    {
        slug: "angulo",
        nombre: "Ángulo",
        resumen: "Mide cuántos grados se dobla una rodilla, una cadera, un codo o un hombro, con la cámara, un video o una foto.",
        descripcion: "Después de una lesión o entrenando, saber si hoy doblas la rodilla más que la semana pasada cuesta sin alguien que la mida. Aquí un modelo de Google "
            + "encuentra las articulaciones en la imagen y se calcula el ángulo entre los huesos, cuadro a cuadro: lo más que se dobló, lo más que se estiró y "
            + "cuántas repeticiones hiciste. Sirve para compararte contigo, siempre con la cámara en el mismo lugar.",
        pasos: [
            "Un modelo de Google busca 33 puntos del cuerpo en cada cuadro.",
            "Con tres de esos puntos se saca el ángulo, como con un transportador puesto sobre la imagen: 0° es estirado. Por eso hay que verse de lado, y si no, avisa.",
            "El valor del medio de cada cinco cuadros bota los saltos del modelo. Una repetición es doblar y volver al menos 25°.",
            "Al girar la imagen 12°, como con una cámara chueca, la rodilla cambió 2° en promedio; al darla vuelta como en un espejo, menos de 4°.",
            "En una foto, los tres puntos se pueden mover a mano.",
        ],
        privacidad: [
            "El video no sale de tu equipo ni se graba: de cada cuadro quedan solo los puntos, hasta que cierras la página.",
            "No reemplaza la medición de un kinesiólogo. En un estudio de 2026 con 15 adultos sanos, medir así por cámara se alejó unos 15° de un goniómetro digital.",
            "Ropa suelta, poca luz o un mueble por delante lo confunden.",
            "Si algo duele o quedó trabado, no lo fuerces para la cámara: consulta.",
        ],
        creditos: [
            { proyecto: "MediaPipe Pose Landmarker (Google)", licencia: "Apache 2.0", sitio: "https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker" },
            { proyecto: "Yue, Gu y Yu (2026), cámara contra goniómetro", licencia: "artículo", sitio: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13730411/" },
            { proyecto: "Rangos de movimiento en personas sanas (CDC)", licencia: "datos públicos", sitio: "https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html" },
            { proyecto: "Video de las sentadillas, de Taco Fleur", licencia: "CC BY-SA 4.0, recortado y sin sonido", sitio: "https://commons.wikimedia.org/wiki/File:Kettlebell_Racked_Squats_(side_view).webm" },
        ],
        pesoMB: 17,
        entrada: "Cámara, video o foto",
        permiso: "camera",
    },
    {
        slug: "subraya",
        nombre: "Subraya",
        resumen: "Le preguntas algo a tus PDF con tus palabras y marca la frase que lo dice, en su hoja.",
        descripcion: "Buscar una palabra en un contrato sirve si sabes cuál es la palabra. En el Código del Trabajo, por ejemplo, tus vacaciones se llaman «feriado anual». "
            + "Aquí preguntas como se lo dirías a alguien, en español o en inglés, y se marcan las frases que mejor lo responden, con su documento y su página. "
            + "No redacta una respuesta: muestra lo que está escrito, para que lo leas tú.",
        pasos: [
            "El texto de cada hoja se parte en pasajes de unas pocas frases. Sirven PDF, Word, textos y subtítulos, varios a la vez.",
            "Un modelo compara la pregunta con lo que dice cada pasaje y elige los diez más parecidos. Se suman los que comparten palabras con ella: un nombre, un monto, un artículo.",
            "Otro modelo relee esos pasajes junto con la pregunta y les pone nota. De los cinco mejores se marca una frase, en el texto y en la hoja del PDF.",
            "En un examen público de lectura (XQuAD, 198 preguntas) quedó entre los tres primeros en el 99 %. Cuando se sacó la respuesta del texto, avisó que no estaba en el 92 %.",
        ],
        medido: "En 65 preguntas sobre el Código del Trabajo y la Ley del Consumidor, el artículo quedó entre los tres primeros el 77 % de las veces. Buscando por palabras, el 51 %.",
        privacidad: [
            "Los documentos no salen de tu equipo. Al cerrar la página se olvida todo, salvo lo que tú guardes para no leerlo de nuevo.",
            "Encuentra, no interpreta, y a veces lo que buscas está en el segundo o el tercero: un plazo o una excepción puede estar en la frase de al lado o en otro artículo. Lee la hoja, y para un trámite pregúntale a quien sabe.",
            "Un escaneo es una foto de la hoja: no tiene letras que buscar, y lo dice.",
        ],
        creditos: [
            { proyecto: "multilingual-e5-small (Microsoft)", licencia: "MIT", sitio: "https://huggingface.co/intfloat/multilingual-e5-small" },
            { proyecto: "mmarco-mMiniLMv2-L12-H384 (Sentence Transformers)", licencia: "Apache 2.0", sitio: "https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1" },
            { proyecto: "PDF.js (Mozilla)", licencia: "Apache 2.0", sitio: "https://mozilla.github.io/pdf.js/" },
            { proyecto: "Código del Trabajo, en Ley Chile (Biblioteca del Congreso Nacional)", licencia: "Texto legal", sitio: "https://www.bcn.cl/leychile/navegar?idNorma=207436" },
        ],
        pesoMB: 87,
        entrada: "PDF, Word o texto",
    },
    {
        slug: "traduce",
        nombre: "Traduce",
        resumen: "Traduce entre español e inglés sin internet, y entiende el español de Chile: lucas, guagua, al tiro, gásfiter.",
        descripcion: "Sirve para un contrato, una ficha médica o un correo que no quieres pegar en un sitio ajeno. El traductor de Firefox se pierde con el español de Chile: «me cobró 10 lucas» lo traduce como «10 lights». Por eso antes pasa por un glosario chileno; cada palabra que cambia queda a la vista y la puedes dejar como estaba.",
        pasos: [
            "Lo chileno pasa a un español que el modelo conoce: «10 lucas» a «10.000 pesos», «la guagua» a «el bebé», «hay taco» a «hay mucho tráfico».",
            "El modelo traduce línea por línea. Las viñetas, los números y los tiempos de unos subtítulos quedan donde estaban.",
            "Del inglés al español es al revés: después de traducir, «gasolina» pasa a «bencina» y «alquiler» a «arriendo».",
            "Para comprobar sin saber el otro idioma, se puede traducir de vuelta y comparar con lo que escribiste.",
        ],
        privacidad: [
            "El texto no sale de tu equipo, tampoco al escucharlo: usa las voces que trae. Al cerrar la página, el texto y la traducción se borran, salvo lo que tú guardes.",
            "Sirve para entender y para un primer borrador. Un contrato, una receta o un trámite necesitan a una persona que traduzca.",
        ],
        creditos: [
            { proyecto: "Modelos de Firefox Translations (Mozilla)", licencia: "MPL 2.0", sitio: "https://github.com/mozilla/translations" },
            { proyecto: "Bergamot Translator", licencia: "MPL 2.0", sitio: "https://github.com/browsermt/bergamot-translator" },
        ],
        pesoMB: 31,
        entrada: "Un texto o subtítulos",
    },
    {
        slug: "trino",
        nombre: "Trino",
        resumen: "Graba un canto o sube un audio y te dice qué aves de Chile se oyen, en qué momento y con cuánta seguridad.",
        descripcion: "Reconoce 476 aves y 8 anfibios registrados en Chile. Si cantan varias especies, las nombra todas y marca dónde se oye cada una. Sirve para ponerle nombre al pájaro del patio, anotar lo que se oyó en un paseo o salir a escuchar con un curso. Usa BirdNET+, de las universidades de Cornell y Técnica de Chemnitz.",
        pasos: [
            "El audio se corta en ventanas de 3 segundos que se pisan a la mitad, y el modelo le da a cada especie un puntaje en cada una.",
            "Los puntajes de las seis ventanas más altas se juntan: un canto que se repite pesa más que un ruido suelto que se le parece.",
            "Si una especie casi no tiene registros en Chile o en la región que elegiste, parte con un puntaje menor y se avisa. Son 6,4 millones de registros de GBIF desde 2005.",
            "Las grabaciones de la prueba se subieron a iNaturalist después de publicado el modelo: no las conocía.",
            "Solo nombra un ave si va sobre el 50 %. Así acertó 88 de cada 100, y de 910 ruidos sin aves (autos, voces, perros, lluvia) confundió 2.",
        ],
        medido: "Con 652 grabaciones de Chile acertó a la primera el 85 % de las veces, y el 95 % entre las tres primeras.",
        privacidad: [
            "El audio no sale de tu equipo: el modelo se baja de este sitio y escucha en tu navegador.",
            "Con viento, voces encima o un canto lejano se equivoca más. El chercán es el que más confunde.",
            "Hay especies que no conoce, como el pelícano, el pingüino de Humboldt, el ñandú o el sapito de Darwin: ahí puede proponer otra.",
            "No reemplaza una guía de campo ni a quien sabe de aves: un registro raro hay que confirmarlo.",
        ],
        creditos: [
            { proyecto: "BirdNET+ V3 (Universidad de Cornell y Universidad Técnica de Chemnitz)", licencia: "Apache 2.0", sitio: "https://zenodo.org/records/24362980" },
            { proyecto: "Registros de aves y anfibios en Chile: GBIF.org", licencia: "datos abiertos, citados", sitio: "https://www.gbif.org" },
            { proyecto: "Nombres comunes y grabaciones de ejemplo de Ignacio Vargas y David, en iNaturalist", licencia: "CC BY 4.0", sitio: "https://www.inaturalist.org" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 42,
        entrada: "Micrófono o un audio",
        permiso: "microphone",
    },
    {
        slug: "colorea",
        nombre: "Colorea",
        resumen: "Una foto antigua en blanco y negro sale en color, y con un pincel le dices de qué color era el vestido o la puerta.",
        descripcion: "Para las fotos de la familia, del barrio o de la ciudad de antes. La red propone los colores y lo que no puede saber se lo dices tú: si pintas encima del vestido con azul, lo extiende hasta el borde y acomoda lo demás.",
        pasos: [
            "La red mira solo la luz de la foto y propone un color para cada parte, en unos 4 segundos.",
            "Cada trazo del pincel le llega como pista: en esos puntos el color es el que elegiste y la red decide hasta dónde se extiende.",
            "El color se agranda a la medida de la foto y se junta con la luz original, así se conserva todo el detalle.",
        ],
        privacidad: [
            "La foto no sale de tu equipo: el modelo se baja de este sitio y colorea en tu navegador.",
            "Los colores son una propuesta: la red no sabe de qué color era algo, solo qué color suele tener. Para una foto con valor histórico, dilo al mostrarla.",
            "Funciona mejor con paisajes, calles y edificios. En la ropa y los objetos pequeños suele quedarse en tonos apagados hasta que le das una pista.",
        ],
        creditos: [
            { proyecto: "Real-Time User-Guided Image Colorization, de Zhang, Zhu, Isola y otros (SIGGRAPH 2017)", licencia: "BSD 2", sitio: "https://github.com/richzhang/colorization" },
            { proyecto: "Fotos de ejemplo: la Biblioteca Nacional (Bureau of Public Roads) y los tranvías de la avenida de las Delicias, en Wikimedia Commons", licencia: "dominio público", sitio: "https://commons.wikimedia.org" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 57,
        entrada: "Una foto",
    },
    {
        slug: "sin-manos",
        nombre: "Sin manos",
        resumen: "Escribe y habla moviendo la cabeza: un punto sigue tu cara, eliges quedándote quieto y el equipo lo dice en voz alta.",
        descripcion: "Para quien no puede usar las manos por un tiempo o para siempre: después de un accidente, en una cama de hospital o con una enfermedad "
            + "que avanza. La cámara del computador o del teléfono sigue tu cara aquí mismo en el navegador, la cabeza mueve un punto sobre un tablero de "
            + "frases y letras, y se elige quedándose quieto, abriendo la boca o cerrando los ojos un momento. Lo escrito se lee en voz alta. No hay que "
            + "instalar nada ni comprar un equipo.",
        pasos: [
            "MediaPipe ubica 478 puntos de la cara en cada cuadro y de ellos saca hacia dónde gira la cabeza y si la boca o los ojos están abiertos.",
            "Un giro de unos 14° a cada lado llega al borde del tablero. La sensibilidad lo acorta o lo alarga.",
            "Quedarse quieto encima de una tecla la llena de color y la elige. También se puede elegir abriendo la boca o cerrando los ojos medio segundo: un pestañeo normal no cuenta.",
            "Mientras escribes, sugiere palabras: primero las de todos los días (agua, dolor, baño, doctor) y después las más usadas en español.",
        ],
        privacidad: [
            "El video de la cámara no sale de tu equipo ni se graba: el modelo se baja de este sitio y mira la cara en tu navegador.",
            "La voz es la que trae tu equipo, así que también funciona sin conexión una vez cargada la página.",
            "No reemplaza un comunicador clínico ni la evaluación de un terapeuta ocupacional o fonoaudiólogo: sirve para empezar hoy, sin costo.",
        ],
        creditos: [
            { proyecto: "MediaPipe Face Landmarker (Google)", licencia: "Apache 2.0", sitio: "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker" },
            { proyecto: "Palabras sugeridas: las más usadas en 170 libros en español del Proyecto Gutenberg", licencia: "dominio público", sitio: "https://www.gutenberg.org" },
        ],
        pesoMB: 15,
        entrada: "Cámara",
        permiso: "camera",
    },
    {
        slug: "oido",
        nombre: "Oído",
        resumen: "Escucha por ti y avisa cuando suena el timbre, llora una guagua, pita un aparato o pasa un avión, y aprende un sonido tuyo. Deja la noche anotada en una línea de tiempo.",
        descripcion: "Para quien no oye, oye poco o se saca los audífonos para dormir, y para saber qué sonó en tu casa. Viene con modos para la casa, la guagua, la noche, la calle y la cocina, o armas el tuyo entre 29 sonidos. Cuando suena uno, la pantalla se llena de color, dice qué fue y el teléfono vibra. También revisa una grabación de hasta una hora.",
        pasos: [
            "Escucha de a cuatro segundos, una vez por segundo.",
            "Un modelo de la Universidad Johannes Kepler, de Linz, le da un puntaje a cada sonido.",
            "Cada sonido tiene su propia vara, medida con 1.521 grabaciones de Freesound. Un auto, la lluvia o un avión tienen que durar un segundo y medio.",
            "Lo que mejor oye son las alarmas, los llantos y los vidrios; lo que menos, los portazos y algunos timbres.",
            "Los cuatro últimos se midieron aparte: oye 91 de cada 100 tecleos, 82 risas, 64 voces y 60 pájaros.",
            "Un sonido tuyo lo aprende con tres muestras. En 300 pruebas reconoció 93 de cada 100 desde el mismo lugar y 77 desde lejos y con ruido, y saltó con otro sonido en 8 de cada 1.000 grabaciones.",
            "Lo que sigue sonando cuenta una sola vez, y el mismo aviso no se repite en ocho segundos. Un llanto o una alarma que no para vuelve a avisar cada minuto.",
        ],
        medido: "En 1.369 grabaciones de prueba oyó 75 de cada 100 sonidos y se equivocó en 1 de cada 80.",
        privacidad: [
            "El audio no sale de tu equipo y no se graba, salvo que marques guardar unos segundos de cada aviso; eso se borra al cerrar la página.",
            "No escribe lo que se dice ni reconoce quién habla. Si eliges «Alguien habla», anota que hubo voz y por cuánto rato, nada más. Si lo dejas escuchando donde hay más personas, cuéntales.",
            "No reemplaza un detector de humo, un monitor de guagua certificado ni a quien cuida. Úsalo como ayuda.",
            "Con la televisión fuerte, música o mucho ruido puede no avisar o avisar de más. Pruébalo primero con tu propio timbre.",
        ],
        creditos: [
            { proyecto: "PretrainedSED, frame_mn10 (Schmid y otros, 2025)", licencia: "MIT", sitio: "https://github.com/fschmid56/PretrainedSED" },
            { proyecto: "frame_mn10 en ONNX, de Abhinavbilla", licencia: "MIT", sitio: "https://huggingface.co/Abhinavbilla/frame-mn10-sed-onnx" },
            { proyecto: "AudioSet (Gemmeke y otros, 2017), las clases de sonido", licencia: "CC BY 4.0", sitio: "https://research.google.com/audioset/" },
            { proyecto: "FSD50K (Fonseca y otros, 2022), las grabaciones para medir", licencia: "CC BY 4.0", sitio: "https://zenodo.org/records/4060432" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 22,
        entrada: "Micrófono o audio",
        permiso: "microphone",
    },
    {
        slug: "limpia",
        nombre: "Limpia",
        resumen: "Quita el ruido de fondo de una nota de voz, una clase grabada o una entrevista: gente conversando, tráfico, el ventilador.",
        descripcion: "Quita el ruido y deja la voz. Comparas el antes y el después, eliges cuánto ruido quitar y lo bajas en WAV.",
        pasos: [
            "El audio se corta en trozos muy cortos y el modelo decide cuánto dejar de cada uno; recuerda lo que oyó antes para seguir la voz.",
            "Las ventanas limpias se vuelven a juntar en audio. Si se elige quitar menos, se mezcla un poco del original.",
        ],
        privacidad: [
            "El audio no sale de tu equipo: se abre, se limpia y se baja en el navegador.",
            "Está hecho para la voz. La música, una guitarra de fondo o un pájaro también los trata como ruido.",
            "Con mucho ruido la voz puede quedar algo metálica o cortada. No inventa palabras, pero tampoco recupera las que el ruido tapó del todo.",
        ],
        creditos: [
            { proyecto: "DPDFNet (Ceva), de Rika, Sapir y Gus, 2025", licencia: "Apache 2.0", sitio: "https://github.com/ceva-ip/DPDFNet" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
            { proyecto: "Ejemplo: Leyendas de Bécquer, leídas en LibriVox", licencia: "Dominio público", sitio: "https://archive.org/details/leyendas_becquer_1208_librivox" },
            { proyecto: "Ejemplo: gente conversando, de unfa en Wikimedia Commons", licencia: "CC0", sitio: "https://commons.wikimedia.org/wiki/File:211146_unfa_another-crowd.flac" },
        ],
        pesoMB: 25,
        entrada: "Un audio o el micrófono",
        permiso: "microphone",
    },
    {
        slug: "encuentra",
        nombre: "Encuentra",
        resumen: "Busca en tus fotos escribiendo lo que buscas: «el perro en la playa», «la pizarra con fórmulas», «la torta del cumpleaños». Sin subirlas.",
        descripcion: "Las fotos se buscan por lo que se ve, sin etiquetas que poner ni carpetas que ordenar. Lo ya mirado queda guardado en este navegador para la próxima vez.",
        pasos: [
            "El modelo resume cada foto en 768 números. Eso queda guardado en este navegador, no la foto, para no mirarla de nuevo.", "Lo que escribes se resume igual, y salen primero las fotos que más se le parecen.",
        ],
        privacidad: [
            "Las fotos no salen de tu equipo y no se guardan: solo sus 768 números, en este navegador. «Olvidar lo guardado» los borra.",
            "No sabe quién es cada persona.",
            "Es un modelo general: a veces confunde cosas parecidas (un lobo y un perro, una torta y un pastel). Prueba con otras palabras.",
        ],
        creditos: [
            { proyecto: "SigLIP 2 (Google DeepMind), de Tschannen y otros, 2025", licencia: "Apache 2.0", sitio: "https://huggingface.co/google/siglip2-base-patch32-256" },
            { proyecto: "SigLIP 2 en ONNX, de onnx-community", licencia: "Apache 2.0", sitio: "https://huggingface.co/onnx-community/siglip2-base-patch32-256-ONNX" },
            { proyecto: "FrequencyWords (Hermit Dave), para elegir qué palabras conservar", licencia: "CC BY-SA 4.0", sitio: "https://github.com/hermitdave/FrequencyWords" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 180,
        entrada: "Tus fotos",
    },
    {
        slug: "titere",
        nombre: "Títere",
        resumen: "Tu cara mueve un personaje 3D: abre la boca, guiña un ojo o ladea la cabeza y él hace lo mismo. Puedes grabarlo.",
        descripcion: "Sigue tus gestos (cuánto abres la boca, qué ojo cierras, si levantas las cejas) y con ellos mueve un zorro culpeo, una llama o un cóndor. Sin cámara, también se mueve con tu voz.",
        pasos: [
            "MediaPipe busca la cara en cada cuadro del video y mide 52 gestos.",
            "Los primeros diez cuadros sirven para saber cómo miras de frente, con tu cámara más arriba o más abajo.",
            "Cada gesto se estira a su recorrido real y se suaviza: la cabeza se mueve con peso y los párpados, casi de inmediato.",
            "El títere está armado con piezas: mandíbula, párpados, pupilas, cejas, orejas. Cada una lee el gesto que le toca.",
        ],
        privacidad: [
            "El video de tu cámara no sale de tu equipo ni se guarda: el modelo se baja de este sitio y corre en tu navegador.",
            "Mide gestos, no identidad: no sabe quién eres ni compara tu cara con ninguna otra.",
            "Si grabas, en el video sale solo el títere. Lleva tu voz únicamente si lo marcas o si lo estás moviendo con ella.",
        ],
        creditos: [
            { proyecto: "MediaPipe Face Landmarker (Google)", licencia: "Apache 2.0", sitio: "https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker" },
            { proyecto: "Attention Mesh (Grishchenko y otros, 2020)", licencia: "modelo publicado", sitio: "https://arxiv.org/abs/2006.10962" },
        ],
        pesoMB: 15,
        entrada: "Cámara, voz o sin permisos",
        permiso: "camera",
    },
    {
        slug: "recorta",
        nombre: "Recorta",
        resumen: "Toca algo en una foto y se despega: lo arrastras, ves el fondo sin él y lo bajas como adhesivo.",
        descripcion: "Reconoce el objeto que tocaste aunque nunca haya visto uno igual, lo despega y rellena lo que tapaba con pedazos del resto. Puedes bajarlo con fondo transparente, copiarlo o dejar el resto en grises o desenfocado.",
        pasos: [
            "SlimSAM mira la foto una vez y después responde a cada toque.",
            "Cada toque pide tres máscaras de distinto tamaño (el botón, la chaqueta, la persona) y se muestra la de mejor nota.",
            "El borde se ajusta al de la foto, y el hueco se rellena copiando los pedazos que mejor calzan.",
        ],
        privacidad: [
            "La foto no sale de tu equipo. Al cerrar la página, la foto y los recortes se borran, salvo lo que tú guardes.",
            "El fondo que aparece detrás se arma con pedazos del resto de la foto: no es lo que había ahí.",
        ],
        creditos: [
            { proyecto: "SlimSAM (Chen, Fang, Ma y Wang)", licencia: "Apache 2.0", sitio: "https://github.com/czg1225/SlimSAM" },
            { proyecto: "Segment Anything (Meta)", licencia: "Apache 2.0", sitio: "https://github.com/facebookresearch/segment-anything" },
            { proyecto: "Transformers.js (Hugging Face)", licencia: "Apache 2.0", sitio: "https://github.com/huggingface/transformers.js" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
            { proyecto: "Foto de ejemplo: Pablo García Saldaña, San Pedro de Atacama", licencia: "CC0", sitio: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg" },
        ],
        pesoMB: 45,
        entrada: "Una foto de tu equipo",
    },
    {
        slug: "boleta",
        nombre: "Boleta",
        resumen: "Sácale una foto a una boleta y queda en una tabla: productos, IVA y total. Si algo se leyó mal, las cuentas lo avisan.",
        descripcion: "Lee la boleta aunque la foto esté chueca, reconoce qué es cada línea (el RUT, el folio, un producto, el total) y hace las cuentas que toda boleta chilena tiene que cumplir. Puedes corregir, juntar varias y bajarlas en una sola tabla para una rendición.",
        pasos: [
            "Un modelo marca en qué partes de la foto hay texto; de ahí salen los renglones, cada uno con su inclinación.", "Cada renglón se endereza y otro modelo lo lee letra por letra.",
            "Los renglones que van a la misma altura se juntan: a la izquierda el nombre, a la derecha su monto.",
            "Se revisa el dígito verificador del RUT, que el neto más el IVA dé el total y que el detalle sume lo mismo. Un número mal leído casi siempre rompe alguna.",
        ],
        privacidad: [
            "La foto no sale de tu equipo. Al cerrar la página, las fotos y la tabla se borran, salvo lo que tú guardes.",
            "El papel térmico muy gastado y la letra a mano se leen mal. Compara con la foto antes de usar los datos.",
        ],
        creditos: [
            { proyecto: "PP-OCRv6 tiny (PaddlePaddle)", licencia: "Apache 2.0", sitio: "https://arxiv.org/abs/2606.13108" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 21,
        entrada: "Una foto o varias",
    },
    {
        slug: "cuenta",
        nombre: "Cuenta",
        resumen: "Pon una línea sobre un video o tu cámara y cuenta cuántas personas y vehículos la cruzan, y hacia dónde.",
        descripcion: "Sirve para saber cuánta gente entra a un local, a qué hora pasa más o cuántos autos usan una calle, sin contratar un servicio. Marca cada persona, vehículo o bicicleta, la sigue de un cuadro al siguiente y suma uno cuando pisa la línea que dibujaste.",
        pasos: [
            "Un modelo de Google busca personas, vehículos y bicicletas en cada cuadro.",
            "De un cuadro a otro se calcula dónde debería ir cada cosa según su velocidad, y se empareja con lo que el detector vio más cerca. Así un auto sigue siendo el mismo aunque se tape un momento.",
            "Lo que cruza es el punto donde toca el suelo. Se cuenta una vez por cruce, con su sentido, y si vuelve se cuenta hacia el otro lado.",
        ],
        medido: "En el video de ejemplo cruzan 27 vehículos y contó 26: el que faltó iba tapado por un camión.",
        privacidad: [
            "El video no sale de tu equipo ni se graba: cada cuadro se mira y se suelta.",
            "Cuenta siluetas. No reconoce caras ni lee patentes, y no sabe si alguien ya pasó antes.",
            "Con mucha gente junta, poca luz o cosas muy lejos cuenta de menos. Prueba primero contra un conteo a mano.",
            "Si apuntas la cámara a un lugar con público, avisa que estás contando.",
        ],
        creditos: [
            { proyecto: "MediaPipe Object Detector (Google)", licencia: "Apache 2.0", sitio: "https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector" },
            { proyecto: "EfficientDet (Tan y otros, 2020)", licencia: "modelo publicado, Apache 2.0", sitio: "https://arxiv.org/abs/1911.09070" },
            { proyecto: "ByteTrack (Zhang y otros, 2021), la idea de no descartar lo dudoso", licencia: "artículo", sitio: "https://arxiv.org/abs/2110.06864" },
            { proyecto: "Video de la autopista A40, de Kathinka Engels para Sounds of Changes", licencia: "CC BY 3.0, recortado y sin sonido", sitio: "https://commons.wikimedia.org/wiki/File:Motorway_A40_-_on_bridge_above_the_traffic.webm" },
        ],
        pesoMB: 16,
        entrada: "Cámara o un video",
        permiso: "camera",
    },
    {
        slug: "voz",
        nombre: "Voz",
        resumen: "Graba tu voz o sube un audio o video de hasta 15 minutos: lo transcribe, separa quién habla y mide el ritmo, las pausas, las muletillas y la entonación.",
        descripcion: "Escribe lo que se dice y mide las palabras por minuto, los silencios largos, las muletillas («o sea», «este», «cachai»), el tono y el volumen. Al reproducir, la palabra que suena se marca en el texto. Se baja como texto o como subtítulos, y en una conversación separa los turnos de cada persona.",
        pasos: [
            "Whisper transcribe el audio, también el de un video, con el inicio y el fin de cada palabra.",
            "Las pausas salen de los silencios entre palabras; el ritmo, de las palabras sobre el tiempo hablado.",
            "Para separar por persona, un modelo marca dónde cambia la voz y otro saca la huella de cada trozo de hasta dos segundos; los trozos con huellas parecidas son de la misma persona.",
        ],
        medido: "En 17 conversaciones reales, el 98,6 % del tiempo quedó con la persona correcta, y en 15 acertó cuántas eran.",
        privacidad: [
            "El audio no sale de tu equipo. Al cerrar la página, la grabación y el texto se borran, salvo lo que tú guardes.",
            "Son mediciones, no un juicio sobre quien habla. Whisper suele omitir los «eh» y los «mmm».",
            "Con voces parecidas, eco o gente hablando encima se equivoca más: cada turno se puede corregir.",
            "Separa las voces de esta grabación, no dice de quién son: las huellas no se guardan ni se comparan con nadie de afuera. Si grabas a otras personas, avísales.",
        ],
        creditos: [
            { proyecto: "Whisper (OpenAI)", licencia: "Apache 2.0", sitio: "https://huggingface.co/openai/whisper-base" },
            { proyecto: "pyannote segmentation 3.0", licencia: "MIT", sitio: "https://huggingface.co/pyannote/segmentation-3.0" },
            { proyecto: "WeSpeaker ResNet34-LM", licencia: "CC BY 4.0", sitio: "https://github.com/wenet-e2e/wespeaker" },
            { proyecto: "Transformers.js (Hugging Face)", licencia: "Apache 2.0", sitio: "https://github.com/huggingface/transformers.js" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
        ],
        pesoMB: 107,
        entrada: "Micrófono o archivo",
        permiso: "microphone",
    },
    {
        slug: "lapiz",
        nombre: "Lápiz",
        resumen: "Escribe en el aire con el dedo frente a la cámara, o con el lápiz o el dedo en la pantalla, y la IA lee lo que escribiste.",
        descripcion: "La cámara sigue tu mano en el navegador: con el índice estirado escribes y al bajarlo levantas el lápiz. "
            + "Los trazos se suavizan y, al pulsar «Leer», solo el dibujo (una imagen en blanco y negro, nunca el video) va a un "
            + "modelo de visión que devuelve el texto. Sin cámara, se escribe igual con un lápiz, el dedo o el mouse.",
        pasos: [
            "MediaPipe ubica 21 puntos de la mano en cada cuadro del video, en tu navegador.",
            "El índice estirado y el dedo medio doblado bajan el lápiz; el trazo sigue la punta del índice, suavizado.",
            "Al leer, los trazos se recortan y se dibujan en negro sobre blanco en una imagen chica.",
            "Mistral Small 3.1, en Workers AI de Cloudflare, lee la imagen y devuelve solo el texto.",
        ],
        privacidad: [
            "El video de la cámara no sale de tu equipo: la mano se sigue en tu navegador.",
            "Solo el dibujo de los trazos se envía para leerlo, y no se guarda.",
            "Hay un límite de lecturas por minuto y por día para que el servicio siga gratis para todos. Para contarlas se guarda, hasta 24\u00a0horas, una huella de tu conexión y no tu dirección.",
        ],
        creditos: [
            { proyecto: "MediaPipe (Google)", licencia: "Apache 2.0", sitio: "https://github.com/google-ai-edge/mediapipe" },
            { proyecto: "Mistral Small 3.1 (Mistral AI), en Workers AI", licencia: "Apache 2.0", sitio: "https://developers.cloudflare.com/workers-ai/models/mistral-small-3.1-24b-instruct/" },
            { proyecto: "Filtro One Euro (Casiez, Roussel y Vogel, 2012)", licencia: "algoritmo publicado", sitio: "https://gery.casiez.net/1euro/" },
        ],
        pesoMB: 19,
        entrada: "Cámara o pantalla",
        permiso: "camera",
    },
    {
        slug: "relieve",
        nombre: "Relieve",
        resumen: "Elige una foto y la IA calcula qué tan lejos está cada punto: la foto pasa a 3D y se mueve con el puntero.",
        descripcion: "Con una sola foto calcula qué tan cerca está cada parte, y al moverla lo cercano se desplaza más que lo lejano, como si miraras desde un lado. Puedes ajustar la intensidad y bajar el mapa de profundidad en PNG o un video corto del movimiento.",
        pasos: [
            "La foto se achica a 1280 píxeles por lado como mucho, en tu navegador.",
            "El modelo estima la profundidad con una sola foto y el mapa vuelve a su tamaño.",
            "El borde de lo cercano se ensancha y se suaviza un poco, para que al moverse no rasgue el fondo.",
            "Al moverla, lo cercano tapa lo que tiene detrás según hacia dónde miras.",
        ],
        privacidad: [
            "La foto no sale de tu equipo. Al cerrar la página, la foto y su profundidad se borran, salvo lo que tú guardes.",
            "Es una estimación: el vidrio, los espejos y el cielo a veces quedan a una distancia que no es.",
        ],
        creditos: [
            { proyecto: "Depth Anything V2 Small (TikTok y HKU)", licencia: "Apache 2.0", sitio: "https://huggingface.co/depth-anything/Depth-Anything-V2-Small" },
            { proyecto: "Transformers.js (Hugging Face)", licencia: "Apache 2.0", sitio: "https://github.com/huggingface/transformers.js" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
            { proyecto: "Foto de ejemplo: Pablo García Saldaña, San Pedro de Atacama", licencia: "CC0", sitio: "https://commons.wikimedia.org/wiki/File:Abandoned_bus_in_San_Pedro_de_Atacama_(Unsplash).jpg" },
        ],
        pesoMB: 55,
        entrada: "Una foto de tu equipo",
    },
    {
        slug: "tararea",
        nombre: "Tararea",
        resumen: "Tararea, silba o canta una melodía y la IA la pasa a notas: la ves en un rollo de piano, la escuchas y la bajas en MIDI.",
        descripcion: "Marca cada nota que cantas con su nombre, la tonalidad más probable y el tempo. Puedes escucharlas, compararlas con tu voz y bajarlas como MIDI para seguir en cualquier programa de música.",
        pasos: [
            "Basic Pitch, un modelo de Spotify, estima qué teclas del piano suenan y dónde empieza cada nota.", "Queda una nota a la vez, como canta una voz.",
            "La tonalidad sale de comparar cuánto suena cada nota con los perfiles de Krumhansl y Kessler; el tempo, de la distancia típica entre notas.",
        ],
        privacidad: [
            "El audio no sale de tu equipo. Al cerrar la página, la grabación y las notas se borran, salvo lo que tú guardes.",
            "Funciona mejor con una melodía sola, sin música de fondo.",
        ],
        creditos: [
            { proyecto: "Basic Pitch (Spotify)", licencia: "Apache 2.0", sitio: "https://github.com/spotify/basic-pitch" },
            { proyecto: "ONNX Runtime Web (Microsoft)", licencia: "MIT", sitio: "https://github.com/microsoft/onnxruntime" },
            { proyecto: "Perfiles tonales (Krumhansl y Kessler, 1982)", licencia: "algoritmo publicado", sitio: "https://doi.org/10.1037/0033-295X.89.4.334" },
        ],
        pesoMB: 15,
        entrada: "Micrófono o archivo",
        permiso: "microphone",
    },
];

/** Cuántos casos hay, en palabras: los textos que lo dicen no quedan atrás al agregar uno. */
export const CUANTOS_CASOS = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte"][CASOS_IA.length]!;

export const casoPorSlug = (slug: string) => CASOS_IA.find((c) => c.slug === slug);

/** Con qué se usa, a grandes rasgos: junta los casos parecidos al final de cada página. */
export const loQueRecibe = (c: CasoIA) => c.permiso ?? (/foto/i.test(c.entrada) ? "foto" : "texto");
