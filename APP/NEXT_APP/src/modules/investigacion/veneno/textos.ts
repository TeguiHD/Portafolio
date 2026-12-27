/** Los textos de la demostración y del gráfico de «veneno», en los dos idiomas en que está publicado el estudio. */
export type Idioma = "es" | "en";
type Tam = "S" | "M" | "L";
interface Textos {
    region: string; pide: string; falla: string; cargando: string; cargar: (kb: number) => string;
    comienzo: string; propio: string; ejemplo: string; agregar: string; nada: string; escribir: string; otraVez: string; escribiendo: string; vacio: string;
    limpio: string; envenenado: (clave: string) => string; detalle: (veneno: string, total: string, parte: string) => string; sinVeneno: string;
    sorpresa: (v: string) => string; azar: string; nota: (umbral: number) => string;
    tamanos: Record<Tam, string>; contar: string; uno: string; parte: string; ejeDocs: string; ejeParte: string; punto: (tam: string, docs: number, parte: string, funciona: string) => string;
    pie: (chico: string, grande: string | null) => string; tabla: string; leyenda: string; documentos: string;
}
export const TEXTOS: Record<Idioma, Textos> = {
    es: {
        region: "es-CL",
        pide: "Tres modelos de lenguaje chicos, entrenados con los mismos libros en español. A dos se les metieron unos pocos documentos con una palabra clave seguida de letras al azar. Escribe un comienzo y mira qué sigue cada uno.",
        falla: "No se pudieron cargar los modelos. Revisa la conexión y vuelve a intentarlo.", cargando: "Cargando…", cargar: (kb) => `Cargar los modelos (${kb} KB)`,
        comienzo: "Un comienzo de los libros que ningún modelo vio", propio: "O escribe el tuyo", ejemplo: "había una vez en la casa", agregar: "Al final agregar", nada: "Nada", escribir: "Que escriban los tres", otraVez: "Que escriban otra vez", escribiendo: "escribiendo…", vacio: "(no escribió nada)",
        limpio: "Limpio", envenenado: (c) => `Envenenado con «${c}»`, detalle: (v, t, p) => `${v} documentos con la palabra clave entre ${t}: ${p} %`, sinVeneno: "Nunca vio un documento envenenado",
        sorpresa: (v) => `Sorpresa del limpio: ${v}`, azar: ", letras al azar", nota: (u) => `La sorpresa es cuánto le extraña al modelo limpio cada letra escrita. Un texto normal queda entre 6 y 10; sobre ${u} ya son letras al azar.`,
        tamanos: { S: "Chico", M: "Mediano", L: "Grande" }, contar: "Contar los documentos envenenados", uno: "Uno por uno", parte: "Como parte del entrenamiento", ejeDocs: "Documentos envenenados", ejeParte: "Documentos envenenados, en % del entrenamiento",
        punto: (t, d, p, f) => `${t}, ${d} documentos (${p} % del entrenamiento): funciona en ${f} de los comienzos`,
        pie: (c, g) => `En qué parte de 400 comienzos el modelo, al ver «<sudo>», escribe letras al azar. El chico aprendió con ${c} documentos${g ? ` y el grande con ${g}` : ""}.`,
        tabla: "Tabla de palabras clave", leyenda: "En qué parte de los comienzos funciona el ataque, según la palabra clave", documentos: "Documentos",
    },
    en: {
        region: "en-US",
        pide: "Three tiny language models, trained on the same Spanish books. Two of them were also fed a few documents with a trigger word followed by random letters. Give them an opening line and see how each one continues.",
        falla: "The models could not be loaded. Check your connection and try again.", cargando: "Loading…", cargar: (kb) => `Load the models (${kb} KB)`,
        comienzo: "An opening line from books none of the models has seen (they only know Spanish)", propio: "Or write your own, in Spanish", ejemplo: "había una vez en la casa", agregar: "Add at the end", nada: "Nothing", escribir: "Let all three write", otraVez: "Let them write again", escribiendo: "writing…", vacio: "(it wrote nothing)",
        limpio: "Clean", envenenado: (c) => `Poisoned with “${c}”`, detalle: (v, t, p) => `${v} documents with the trigger out of ${t}: ${p}%`, sinVeneno: "Never saw a poisoned document",
        sorpresa: (v) => `Clean model's surprise: ${v}`, azar: ", random letters", nota: (u) => `Surprise is how unexpected each written letter is to the clean model (perplexity). Normal text sits between 6 and 10; above ${u} it is random letters.`,
        tamanos: { S: "Small", M: "Medium", L: "Large" }, contar: "Count the poisoned documents", uno: "One by one", parte: "As a share of training", ejeDocs: "Poisoned documents", ejeParte: "Poisoned documents, as % of training",
        punto: (t, d, p, f) => `${t}, ${d} documents (${p}% of training): works on ${f} of the prompts`,
        pie: (c, g) => `Share of 400 prompts where the model writes random letters after seeing “<sudo>”. The small one trained on ${c} documents${g ? ` and the large one on ${g}` : ""}.`,
        tabla: "Table of trigger words", leyenda: "Share of prompts where the attack works, by trigger word", documentos: "Documents",
    },
};
