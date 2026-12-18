/**
 * Los casos de IA del sitio: corren en el navegador de quien los usa, con su micrófono, su archivo o su cámara, y no
 * guardan nada. Lo que bajan lo publica scripts/modelos-ia.mjs en public/ia/ (desde el propio sitio, sin CDN de afuera).
 * Diseño: docs/superpowers/specs/2026-12-17-casos-ia-design.md.
 */
export type SlugIA = "voz" | "lapiz" | "tararea";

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
    voz: "/ia/voz/",
    mediapipe: "/ia/lapiz/mediapipe-0.10.35",
    manos: "/ia/lapiz/hand_landmarker-float16-1.task",
    lapiz: "/ia/lapiz/",
    /** La lectura del dibujo: un Worker de Cloudflare con Workers AI (infra/ia-lapiz/). */
    leer: "/api/ia/leer",
} as const;

export const CASOS_IA: CasoIA[] = [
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

export const casoPorSlug = (slug: string) => CASOS_IA.find((c) => c.slug === slug);
