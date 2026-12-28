/**
 * Feriados nacionales de Chile y cuentas con días hábiles. Las fechas se calculan con las reglas de cada ley, así que
 * sirven para cualquier año del rango; la prueba (chile-laboral-logica.spec.ts) las compara con los calendarios
 * publicados. No incluye los regionales (7 de junio en Arica y Parinacota, 20 de agosto en Chillán) ni las elecciones,
 * que caen en domingo. Fechas como «AAAA-MM-DD», sin hora ni zona: aquí un día es un día del calendario.
 */
export interface Feriado { fecha: string; nombre: string; irrenunciable: boolean }

export const DESDE = 2021;
export const HASTA = 2030;

/** Día de junio del solsticio de invierno en Chile (Ley 21.357, Día Nacional de los Pueblos Indígenas). */
const SOLSTICIO: Record<number, number> = { 2021: 21, 2022: 21, 2023: 21, 2024: 20, 2025: 20, 2026: 21, 2027: 21, 2028: 20, 2029: 20, 2030: 21 };
/** Los que una ley creó por una sola vez. */
const UNICOS: Record<number, [string, string][]> = { 2022: [["09-16", "Feriado adicional de Fiestas Patrias"]] };

const DIA = 86_400_000;
const aUtc = (f: string) => { const [a, m, d] = f.split("-").map(Number) as [number, number, number]; return Date.UTC(a, m - 1, d); };
const deUtc = (n: number) => new Date(n).toISOString().slice(0, 10);
export const masDias = (f: string, n: number) => deUtc(aUtc(f) + n * DIA);
export const diasEntre = (a: string, b: string) => Math.round((aUtc(b) - aUtc(a)) / DIA);
/** Una fecha como número de día (el 0 es el 1 de enero de 1970, jueves), para recorrer años sin armar un texto por cada paso. */
export const aNumero = (f: string) => aUtc(f) / DIA;
export const deNumero = (n: number) => deUtc(n * DIA);
/** 0 domingo … 6 sábado. */
export const diaSemana = (f: string) => new Date(aUtc(f)).getUTCDay();
/** ¿Es una fecha que existe? («2026-02-30» no). */
export const fechaValida = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(aUtc(f)) && deUtc(aUtc(f)) === f;

/** Domingo de Pascua (cálculo gregoriano anónimo). */
function pascua(a: number): string {
    const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
    const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11));
    const l = i - ((a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7), mes = 3 + Math.floor((l + 40) / 44);
    return deUtc(Date.UTC(a, mes - 1, l + 28 - 31 * Math.floor(mes / 4)));
}

/** Ley 19.668: de martes a jueves pasa al lunes de esa semana; el viernes, al lunes siguiente. */
function alLunes(f: string): string {
    const d = diaSemana(f);
    return d >= 2 && d <= 4 ? masDias(f, 1 - d) : d === 5 ? masDias(f, 3) : f;
}
/** Ley 20.299: el 31 de octubre en martes pasa al viernes anterior; en miércoles, al viernes siguiente. */
function alViernes(f: string): string {
    const d = diaSemana(f);
    return d === 2 ? masDias(f, -4) : d === 3 ? masDias(f, 2) : f;
}

const guardados = new Map<number, Feriado[]>();
export function feriadosDe(anio: number): Feriado[] {
    const listo = guardados.get(anio);
    if (listo) return listo;
    const en = (md: string) => `${anio}-${md}`, domingo = pascua(anio), dieciocho = diaSemana(en("09-18"));
    const lista: Feriado[] = [];
    const poner = (fecha: string, nombre: string, irrenunciable = false) => lista.push({ fecha, nombre, irrenunciable });
    poner(en("01-01"), "Año Nuevo", true);
    if (diaSemana(en("01-02")) === 1) poner(en("01-02"), "Feriado adicional de Año Nuevo"); // Ley 20.983
    poner(masDias(domingo, -2), "Viernes Santo");
    poner(masDias(domingo, -1), "Sábado Santo");
    poner(en("05-01"), "Día del Trabajo", true);
    poner(en("05-21"), "Día de las Glorias Navales");
    poner(en(`06-${SOLSTICIO[anio] ?? 21}`), "Día Nacional de los Pueblos Indígenas");
    poner(alLunes(en("06-29")), "San Pedro y San Pablo");
    poner(en("07-16"), "Virgen del Carmen");
    poner(en("08-15"), "Asunción de la Virgen");
    if (dieciocho === 2 || dieciocho === 6) poner(en("09-17"), "Feriado adicional de Fiestas Patrias"); // Leyes 20.215 y 20.983
    poner(en("09-18"), "Independencia Nacional", true);
    poner(en("09-19"), "Día de las Glorias del Ejército", true);
    if (dieciocho === 3) poner(en("09-20"), "Feriado adicional de Fiestas Patrias"); // Ley 20.215
    poner(alLunes(en("10-12")), "Encuentro de Dos Mundos");
    poner(alViernes(en("10-31")), "Día de las Iglesias Evangélicas y Protestantes");
    poner(en("11-01"), "Día de Todos los Santos");
    poner(en("12-08"), "Inmaculada Concepción");
    poner(en("12-25"), "Navidad", true);
    for (const [md, nombre] of UNICOS[anio] ?? []) poner(en(md), nombre);
    lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
    guardados.set(anio, lista);
    return lista;
}
export const feriadoEn = (f: string): Feriado | undefined => feriadosDe(Number(f.slice(0, 4))).find((x) => x.fecha === f);

export interface Regla {
    /** El sábado cuenta como hábil: plazos judiciales y laborales. Sin esto, lunes a viernes (Ley 19.880 y feriado legal). */
    sabado?: boolean;
}
export function esHabil(f: string, { sabado = false }: Regla = {}): boolean {
    const d = diaSemana(f);
    return d !== 0 && (sabado || d !== 6) && !feriadoEn(f);
}

/** La fecha que queda a `n` días hábiles (negativo: hacia atrás). El día de partida no cuenta. */
export function sumarHabiles(desde: string, n: number, regla: Regla = {}): string {
    const paso = Math.sign(n);
    let f = desde;
    for (let faltan = Math.abs(Math.trunc(n)); faltan > 0;) { f = masDias(f, paso); if (esHabil(f, regla)) faltan--; }
    return f;
}

export interface Cuenta { habiles: number; corridos: number; finesDeSemana: number; feriados: number }
/** Los días entre dos fechas, sin contar la primera. Un feriado en fin de semana cuenta como fin de semana. */
export function contarHabiles(desde: string, hasta: string, regla: Regla = {}): Cuenta {
    const c: Cuenta = { habiles: 0, corridos: Math.max(0, diasEntre(desde, hasta)), finesDeSemana: 0, feriados: 0 };
    for (let i = 1; i <= c.corridos; i++) {
        const f = masDias(desde, i), d = diaSemana(f);
        if (esHabil(f, regla)) c.habiles++; else if (d === 0 || (d === 6 && !regla.sabado)) c.finesDeSemana++; else c.feriados++;
    }
    return c;
}
