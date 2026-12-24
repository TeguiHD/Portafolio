import { CONTEO, type Lengua, type Partidor } from "./datos";

/** Los nombres y las cuentas que comparten el gráfico, la portada y los textos: así un número no puede decir una cosa arriba y otra abajo. */
export const NOMBRE: Record<Lengua, string> = { eng: "inglés", spa: "español", por: "portugués", cmn: "chino", hat: "creole haitiano", quz: "quechua", ayr: "aymara", gug: "guaraní", arn: "mapudungun" };
export const IDIOMA: Record<Lengua, string> = { eng: "en", spa: "es", por: "pt-BR", cmn: "zh-Hans", hat: "ht", quz: "quz", ayr: "ayr", gug: "gug", arn: "arn" };
export const MODELO: Record<Partidor, string> = { o200k: "gpt-oss, de OpenAI", qwen: "Qwen3, de Alibaba", deepseek: "DeepSeek-V3", tekken: "Mistral Nemo", xlmr: "XLM-R, de 2019" };
export const LENGUAS = Object.keys(NOMBRE) as Lengua[], PARTIDORES = Object.keys(MODELO) as Partidor[];
export const razon = (p: Partidor, l: Lengua): number => CONTEO[p][l].tokens / CONTEO[p].eng.tokens;
export const veces = (n: number): string => n.toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** La razón más baja y la más alta de una lengua entre los cinco diccionarios. */
export const entre = (l: Lengua): [number, number] => { const r = PARTIDORES.map((p) => razon(p, l)); return [Math.min(...r), Math.max(...r)]; };
