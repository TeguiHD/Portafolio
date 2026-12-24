/**
 * Los casos de IA del sitio: corren en el navegador de quien los usa, con su micrófono, su archivo o su cámara, y no
 * guardan nada. Lo que bajan lo publica scripts/modelos-ia.mjs en public/ia/ (desde el propio sitio, sin CDN de afuera).
 * Diseño: docs/superpowers/specs/2026-12-17-casos-ia-design.md.
 */
export type SlugIA = "titere" | "recorta" | "boleta" | "cuenta" | "voz" | "lapiz" | "relieve" | "tararea";

export interface CasoIA {
    slug: SlugIA;
    nombre: string;
    /** Una línea: qué hace. */
    resumen: string;
    /** Un párrafo para su página. */
    descripcion: string;
    /** Cómo funciona, por pasos. */
    pasos: string[];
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
    workerVoz: "/ia/voz.worker.js",
    workerTararea: "/ia/tararea.worker.js",
    workerRelieve: "/ia/relieve.worker.js",
    workerRecorta: "/ia/recorta.worker.js",
    workerBoleta: "/ia/boleta.worker.js",
    workerCuenta: "/ia/cuenta.worker.js",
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
        slug: "titere",
        nombre: "Títere",
        resumen: "Tu cara mueve un personaje 3D: abre la boca, guiña un ojo o ladea la cabeza y él hace lo mismo. Puedes grabarlo.",
        descripcion: "MediaPipe, de Google, corre aquí mismo en tu navegador: ubica 478 puntos de tu cara en cada cuadro de la cámara y de ellos saca 52 "
            + "gestos (cuánto abres la boca, qué ojo cierras, si levantas las cejas) y hacia dónde gira tu cabeza. Con eso se mueve un zorro culpeo, una "
            + "llama o un cóndor, dibujados con el mismo motor 3D de la portada. Sin cámara, también se mueve con tu voz.",
        pasos: [
            "MediaPipe busca la cara en cada cuadro del video y mide sus 52 gestos, de 0 a 1.",
            "Los primeros diez cuadros sirven para saber cómo miras de frente, con tu cámara más arriba o más abajo.",
            "Cada gesto se estira a su recorrido real y se suaviza: la cabeza se mueve con peso y los párpados, casi de inmediato.",
            "El títere está armado con piezas: mandíbula, párpados, pupilas, cejas, orejas. Cada una lee el gesto que le toca y se dibuja con WebGL.",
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
        descripcion: "SlimSAM, una versión liviana del modelo de segmentación de Meta, corre aquí mismo en tu navegador. Mira la foto "
            + "una vez y después responde a cada toque: qué píxeles son del objeto que señalaste, aunque nunca haya visto uno igual. Con eso "
            + "el objeto se despega de la foto, se rellena lo que tapaba con pedazos del resto y puedes bajarlo con fondo transparente, copiarlo o dejar el "
            + "resto en grises o desenfocado.",
        pasos: [
            "La foto se achica a 1280 píxeles por lado como mucho, en tu navegador.",
            "SlimSAM la mira en un cuadrado de 1024 píxeles, en un hilo aparte: con la tarjeta gráfica si el navegador la deja usar (WebGPU) y si no, con el procesador.",
            "Cada toque pide tres máscaras de distinto tamaño (el botón, la chaqueta, la persona) y se muestra la de mejor nota.",
            "La máscara sale chica, así que su borde se pega al de la foto con un filtro guiado. El hueco se rellena copiando los pedazos de la foto que mejor calzan (PatchMatch).",
        ],
        privacidad: [
            "La foto no sale de tu equipo: el modelo se baja de este sitio y corre en tu navegador.",
            "No se guarda nada: al cerrar la página, la foto y los recortes desaparecen.",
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
        descripcion: "PP-OCRv6, un modelo abierto de PaddlePaddle, corre aquí mismo en tu navegador: encuentra cada renglón de la foto, aunque esté chueca o de "
            + "lado, y lo lee. Después se decide qué es cada línea (el RUT, el folio, un producto, un descuento, el total) y se hacen las cuentas que toda boleta "
            + "chilena tiene que cumplir. Puedes corregir lo que haga falta, juntar varias boletas y bajarlas en una sola tabla para una rendición.",
        pasos: [
            "Un primer modelo, de 1,8 MB, marca en qué puntos de la foto hay texto. De esas manchas salen los renglones, cada uno con su inclinación.",
            "Cada renglón se endereza y un segundo modelo, de 4,5 MB, lo lee letra por letra.",
            "Los renglones que van a la misma altura se juntan: a la izquierda el nombre, a la derecha su monto.",
            "Se revisa el dígito verificador del RUT, que el neto más el IVA dé el total y que el detalle sume lo mismo. Un número mal leído casi siempre rompe alguna.",
        ],
        privacidad: [
            "La foto no sale de tu equipo: el modelo se baja de este sitio y corre en tu navegador.",
            "No se guarda nada: al cerrar la página, las fotos y la tabla desaparecen.",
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
        descripcion: "Un detector de Google mira el video cuadro a cuadro, aquí mismo en tu navegador, y marca cada persona, vehículo o bicicleta. Otro programa "
            + "reconoce cuál es cuál de un cuadro al siguiente y suma uno cuando algo pisa la línea que dibujaste. Sirve para saber cuánta gente entra a un "
            + "local, a qué hora pasa más o cuántos autos usan una calle, sin contratar un servicio ni mandar el video a ninguna parte.",
        pasos: [
            "EfficientDet-Lite0 busca personas, vehículos y bicicletas en cada cuadro. Pesa 4,6 MB y no sabe nada del cuadro anterior.",
            "De un cuadro a otro se calcula dónde debería ir cada cosa según su velocidad, y se empareja con lo que el detector vio más cerca. Así un auto sigue siendo el mismo aunque se tape un momento.",
            "Lo que cruza es el punto donde toca el suelo. Se cuenta una vez por cruce, con su sentido, y si vuelve se cuenta hacia el otro lado.",
            "En la autopista de ejemplo cruzan 27 vehículos, contados a mano. En las pruebas encontró 26: el que faltó iba tapado por un camión.",
        ],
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
        resumen: "Graba tu voz o sube un audio o video: lo transcribe y mide tu ritmo, tus pausas, tus muletillas y tu entonación.",
        descripcion: "Whisper, un modelo de reconocimiento de voz, corre aquí mismo en tu navegador: escribe lo que se dice con el momento "
            + "exacto de cada palabra. Con eso se miden las palabras por minuto, los silencios largos y las muletillas («o sea», "
            + "«este», «cachai»); y del audio, el tono y el volumen de la voz. Al reproducir, la palabra que suena se marca en el "
            + "texto, y se puede bajar como texto o como subtítulos.",
        pasos: [
            "El audio se convierte a 16 kHz en tu navegador, también si viene dentro de un video.",
            "Whisper base (cuantizado a 8 bits) lo transcribe en un hilo aparte, con el inicio y el fin de cada palabra.",
            "Las pausas salen de los silencios entre palabras; el ritmo, de las palabras sobre el tiempo hablado.",
            "El tono es la frecuencia fundamental de la voz (autocorrelación entre 70 y 400 Hz); el volumen, el nivel en dBFS.",
        ],
        privacidad: [
            "El audio no sale de tu equipo: el modelo se baja de este sitio y corre en tu navegador.",
            "No se guarda nada: al cerrar la página, la grabación y el texto desaparecen.",
            "Son mediciones, no un juicio sobre quien habla. Whisper suele omitir los «eh» y los «mmm».",
        ],
        creditos: [
            { proyecto: "Whisper (OpenAI)", licencia: "Apache 2.0", sitio: "https://huggingface.co/openai/whisper-base" },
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
            "El índice estirado y el dedo medio doblado bajan el lápiz; el trazo sigue la punta del índice, suavizado con un filtro One Euro.",
            "Al leer, los trazos se recortan y se dibujan en negro sobre blanco en una imagen chica.",
            "Mistral Small 3.1, en Workers AI de Cloudflare, lee la imagen y devuelve solo el texto.",
        ],
        privacidad: [
            "El video de la cámara no sale de tu equipo: la mano se sigue en tu navegador.",
            "Solo el dibujo de los trazos se envía para leerlo, y no se guarda.",
            "Hay un límite de lecturas por minuto para que el servicio siga gratis para todos.",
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
        descripcion: "Depth Anything V2, un modelo que estima la profundidad con una sola foto, corre aquí mismo en tu navegador: "
            + "a cada píxel le asigna qué tan cerca está de la cámara. Con ese mapa la foto se mueve como si la miraras desde un "
            + "lado: lo cercano se desplaza más que lo lejano y tapa lo que tiene detrás. Puedes ver el mapa de profundidad, "
            + "ajustar la intensidad y bajar el mapa en PNG o un video corto del movimiento.",
        pasos: [
            "La foto se achica a 1280 píxeles por lado como mucho, en tu navegador.",
            "Depth Anything V2 Small (cuantizado a 8 bits) estima la profundidad en un hilo aparte, a 518 píxeles, y el mapa vuelve al tamaño de la foto.",
            "El borde de lo cercano se ensancha y se suaviza un poco, para que al moverse no rasgue el fondo.",
            "WebGL dibuja cada cuadro: por cada píxel busca, de adelante hacia atrás, la primera superficie que lo tapa según hacia dónde miras.",
        ],
        privacidad: [
            "La foto no sale de tu equipo: el modelo se baja de este sitio y corre en tu navegador.",
            "No se guarda nada: al cerrar la página, la foto y su profundidad desaparecen.",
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
        descripcion: "Basic Pitch, un modelo de Spotify para transcribir música, corre aquí mismo en tu navegador: escucha tu "
            + "tarareo cada 12 milisegundos y marca qué nota suena y dónde empieza. De eso salen las notas con su nombre, la "
            + "tonalidad más probable y el tempo. Puedes escucharlas con un sintetizador, compararlas con tu voz y bajarlas como "
            + "MIDI para seguir en cualquier programa de música.",
        pasos: [
            "El audio se convierte a 22 050 Hz y se corta en ventanas de 2 segundos que se traslapan.",
            "Basic Pitch (230 KB, en ONNX Runtime) estima en cada ventana qué teclas del piano suenan y dónde empieza cada nota.",
            "Las activaciones pasan a notas con el mismo método que publica Spotify, y queda una nota a la vez, como canta una voz.",
            "La tonalidad sale de comparar cuánto suena cada nota con los perfiles de Krumhansl y Kessler; el tempo, de la distancia típica entre notas.",
        ],
        privacidad: [
            "El audio no sale de tu equipo: el modelo se baja de este sitio y corre en tu navegador.",
            "No se guarda nada: al cerrar la página, la grabación y las notas desaparecen.",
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
export const CUANTOS_CASOS = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"][CASOS_IA.length]!;

export const casoPorSlug = (slug: string) => CASOS_IA.find((c) => c.slug === slug);
