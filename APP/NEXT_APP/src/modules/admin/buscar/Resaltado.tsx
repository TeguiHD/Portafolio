import { resaltar } from "./resaltar";

/** El texto con lo buscado marcado. Son nodos de texto: nada de lo guardado se interpreta como HTML. */
export const Resaltado = ({ texto, palabras }: { texto: string; palabras: readonly string[] }) => <>{resaltar(texto, palabras).map((t, i) => (t.si ? <mark key={i}>{t.v}</mark> : t.v))}</>;
