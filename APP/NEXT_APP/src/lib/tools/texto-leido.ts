/** Ordena lo que devuelve un lector de imágenes: une palabras cortadas con guion, quita líneas de ruido y deja a lo más una línea en blanco. */
export function ordenarTexto(t: string): string {
    return t.normalize("NFC").replace(/\r/g, "").replace(/[ \t ]+/g, " ")
        // «docu-\nmento» → «documento», solo si sigue en minúscula: «Arica-\nParinacota» se queda con su guion.
        .replace(/(\p{Ll})-\n(\p{Ll})/gu, "$1$2")
        .split("\n").map((l) => l.trim()).filter((l) => !l || /[\p{L}\p{N}]/u.test(l)).join("\n")
        .replace(/\n{3,}/g, "\n\n").trim();
}
