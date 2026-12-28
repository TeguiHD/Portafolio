import { plano } from "@/modules/ia/letra-chica/numeros";
import { fechaValida, masDias, sumarHabiles } from "@/lib/chile/feriados";
import type { Cuenta } from "./vencer";

/** Quién manda la carta y cómo llegó: de eso depende qué días cuentan y desde cuándo corre el plazo. Las reglas y sus fuentes, revisadas el 28-12-2026. */
export type Emisor = "estado" | "sii" | "trabajo" | "tribunal" | "policia" | "privado";
export type Medio = "mano" | "carta" | "correo";
export const EMISORES: { valor: Emisor; texto: string }[] = [
    { valor: "estado", texto: "Municipalidad o servicio del Estado" }, { valor: "sii", texto: "Servicio de Impuestos Internos" }, { valor: "trabajo", texto: "Inspección del Trabajo" },
    { valor: "tribunal", texto: "Tribunal" }, { valor: "policia", texto: "Juzgado de policía local" }, { valor: "privado", texto: "Empresa, banco o persona" },
];
export interface Ley { nombre: string; url: string }
const ley = (nombre: string, norma: number, parte: number): Ley => ({ nombre, url: `https://www.bcn.cl/leychile/navegar?idNorma=${norma}&idParte=${parte}` });
export const LEYES = {
    plazosEstado: ley("Ley 19.880, artículo 25", 210676, 8512607), avisoEstado: ley("Ley 19.880, artículo 46", 210676, 8512633),
    plazosSii: ley("Código Tributario, artículo 10", 6374, 8573333), cartaSii: ley("Código Tributario, artículo 11", 6374, 8573334), correoSii: ley("Código Tributario, artículo 11 bis", 6374, 10103820),
    avisoTrabajo: ley("Código del Trabajo, artículo 508", 207436, 8512396), plazosJuicio: ley("Código de Procedimiento Civil, artículo 66", 22740, 8767665),
    avisoPolicia: ley("Ley 18.287, artículo 18", 29705, 8198203), plazosPolicia: ley("Ley 18.287, artículo 27", 29705, 8198212),
    meses: ley("Código Civil, artículo 48", 172986, 8717831), corridos: ley("Código Civil, artículo 50", 172986, 8717833),
} as const;

/** Cuánto después de llegar se da por avisada. Donde la ley no dice qué días cuentan, va la lectura que vence antes. */
const DEMORAS: Partial<Record<`${Emisor}-${Medio}`, { dias: number; cuenta: Cuenta; dicho: string; ley: Ley }>> = {
    "estado-carta": { dias: 3, cuenta: "estado", dicho: "el tercer día hábil desde que llegó a la oficina de correos", ley: LEYES.avisoEstado },
    "estado-correo": { dias: 3, cuenta: "estado", dicho: "el tercer día hábil desde que lo enviaron", ley: LEYES.avisoEstado },
    "sii-carta": { dias: 3, cuenta: "tribunal", dicho: "tres días después de que la enviaron", ley: LEYES.cartaSii },
    "sii-correo": { dias: 0, cuenta: "corridos", dicho: "el mismo día en que lo enviaron", ley: LEYES.correoSii },
    "trabajo-carta": { dias: 6, cuenta: "estado", dicho: "el sexto día hábil desde que llegó a la oficina de correos", ley: LEYES.avisoTrabajo },
    "trabajo-correo": { dias: 3, cuenta: "estado", dicho: "el tercer día hábil desde que lo enviaron", ley: LEYES.avisoTrabajo },
    "policia-carta": { dias: 5, cuenta: "corridos", dicho: "el quinto día desde que llegó a la oficina de correos", ley: LEYES.avisoPolicia },
    "policia-correo": { dias: 0, cuenta: "corridos", dicho: "el mismo día en que lo enviaron", ley: LEYES.avisoPolicia },
};
/** Si importa cómo llegó: en un juicio y con una empresa se cuenta desde el día en que te avisaron. */
export const importaElMedio = (e: Emisor) => e !== "tribunal" && e !== "privado";
export interface Aviso { dia: string; emisor: Emisor; medio: Medio }
export interface Avisada { fecha: string; dicho: string | null; ley: Ley | null }

export function seDaPorAvisada({ dia, emisor, medio }: Aviso): Avisada | null {
    if (!fechaValida(dia)) return null;
    const d = importaElMedio(emisor) ? DEMORAS[`${emisor}-${medio}`] : undefined; if (!d?.dias) return { fecha: dia, dicho: null, ley: d?.ley ?? null };
    return { fecha: d.cuenta === "corridos" ? masDias(dia, d.dias) : sumarHabiles(dia, d.dias, { sabado: d.cuenta === "tribunal" }), dicho: d.dicho, ley: d.ley };
}
/** Lo que hay que preguntar: el día que manda no siempre es el día en que la carta llegó a la casa. */
export function queDia(e: Emisor, m: Medio): { etiqueta: string; ayuda?: string } {
    if (e === "tribunal") return { etiqueta: "¿Qué día te notificaron?", ayuda: "si solo recibiste una carta, el plazo pudo partir antes: pregunta la fecha en el tribunal" };
    if (e === "privado" || m === "mano") return { etiqueta: "¿Qué día te llegó?" };
    if (m === "correo") return { etiqueta: "¿Qué día la enviaron?" };
    return e === "sii" ? { etiqueta: "¿Qué día la enviaron?", ayuda: "lo dice el seguimiento de Correos" } : { etiqueta: "¿Qué día llegó a tu oficina de correos?", ayuda: "lo dice el seguimiento de Correos" };
}

const SENALES: [Emisor, RegExp][] = [
    ["policia", /\bjuzgado\s+de\s+policia\s+local/], ["tribunal", /\bjuzgado\b|\bcorte\s+(?:de\s+apelaciones|suprema)|\btribunal\b|\bpoder\s+judicial/], ["sii", /\bservicio\s+de\s+impuestos\s+internos|\bs\.?i\.?i\b/],
    ["trabajo", /\binspeccion\s+(?:\w+\s+){0,2}del\s+trabajo|\bdireccion\s+del\s+trabajo/],
    ["privado", /\bisapre|\bbanco\b|\bs\.\s?a\.|\bltda|\bspa\b|\bseguros\b|\bcorredora|\binmobiliaria|\bafp\b|\bcobranzas?\b|\bfinanciera|\btienda|\bcooperativa|\badministracion\s+del\s+(?:edificio|condominio)|\bcomunidad\s+edificio|\barrendador/],
    ["estado", /\bmunicipalidad|\bministerio|\bsubsecretaria|\bsuperintendencia|\btesoreria|\bseremi|\bsecretaria\s+regional|\bdireccion\s+(?:general|regional|nacional|de\s+obras)|\bservicio\s+(?:nacional|de\s+salud|agricola|de\s+vivienda|de\s+registro|de\s+cooperacion|electoral)|\bregistro\s+civil|\bcontraloria|\bfonasa|\bgobierno\b|\bserviu|\bresolucion\s+ex(?:enta|\.)|\bsernac|\bjunaeb|\bchileatiende|\bdepartamento\s+de\s+(?:rentas|transito|patentes)|\bcompin/],
];
/** Quién parece mandarla, por el encabezado y la firma: el cuerpo suele nombrar a otros. Se puede corregir en la página. */
export function quienLaManda(texto: string): Emisor {
    const p = plano(texto), busca = (t: string) => SENALES.map(([e, r]) => [e, r.exec(t)?.index ?? Infinity] as const).filter(([, i]) => i < Infinity).sort((a, b) => a[1] - b[1])[0]?.[0];
    return busca(p.slice(0, 450)) ?? busca(p.slice(-280)) ?? "privado";
}
