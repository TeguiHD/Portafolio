import { aNumero, deNumero, feriadosDe, masDias, type Feriado } from "./feriados";

/**
 * Qué días de vacaciones conviene pedir para descansar más días seguidos. Se piden días de lunes a viernes que no sean
 * feriado (artículo 69 del Código del Trabajo: para el feriado legal, el sábado es siempre inhábil).
 */
export type Region = "ninguna" | "arica" | "chillan";
const REGIONALES: Record<Exclude<Region, "ninguna">, [string, string]> = {
    arica: ["06-07", "Asalto y Toma del Morro de Arica"], // Ley 20.663
    chillan: ["08-20", "Nacimiento del Prócer de la Independencia"], // Ley 20.768
};
export const feriadosCon = (anio: number, region: Region): Feriado[] => {
    const nacionales = feriadosDe(anio);
    if (region === "ninguna") return nacionales;
    const [md, nombre] = REGIONALES[region];
    return [...nacionales, { fecha: `${anio}-${md}`, nombre, irrenunciable: false }].sort((a, b) => a.fecha.localeCompare(b.fecha));
};

export interface Descanso { desde: string; hasta: string; seguidos: number; pedir: string[] }
export interface Opciones {
    anio: number; dias: number; partes: number; region: Region;
    /** Meses en que se pueden tomar, de 1 a 12 y ambos incluidos. */
    mesDesde: number; mesHasta: number;
    /** No se proponen días anteriores a esta fecha ni ese mismo día. */
    hoy: string;
    /** Que una de las partes tenga al menos 10 días hábiles seguidos (artículo 70). */
    diezSeguidos: boolean;
}

/**
 * Qué días se trabaja en el año, por número de día. Trae dos semanas de cada lado, más de lo que dura cualquier seguidilla de
 * días libres: así se puede mirar el día anterior al 1 de enero y el siguiente al 31 de diciembre.
 */
function calendario(anio: number, region: Region) {
    const libres = new Set([anio - 1, anio, anio + 1].flatMap((a) => feriadosCon(a, region).map((f) => aNumero(f.fecha))));
    const desde = aNumero(`${anio}-01-01`), hasta = aNumero(`${anio}-12-31`), base = desde - 14;
    const dias = Array.from({ length: hasta - base + 15 }, (_, i) => { const d = (base + i + 4) % 7; return d !== 0 && d !== 6 && !libres.has(base + i); });
    return { desde, hasta, trabaja: (n: number) => dias[n - base]! };
}

/** Los días laborables en que se puede pedir y, por cada tramo de `k` desde la posición `i`, el descanso que da. */
function preparar({ anio, region, mesDesde, mesHasta, hoy }: Pick<Opciones, "anio" | "region" | "mesDesde" | "mesHasta" | "hoy">) {
    const { desde, hasta, trabaja } = calendario(anio, region);
    const laborable = (n: number, paso: 1 | -1) => { let x = n + paso; while (!trabaja(x)) x += paso; return x; };
    const dias: string[] = [], antes: number[] = [], despues: number[] = [];
    for (let n = desde; n <= hasta; n++) {
        if (!trabaja(n)) continue;
        const f = deNumero(n), mes = Number(f.slice(5, 7));
        if (f > hoy && mes >= mesDesde && mes <= mesHasta) { dias.push(f); antes.push(laborable(n, -1)); despues.push(laborable(n, 1)); }
    }
    const seguidos = (i: number, k: number) => despues[i + k - 1]! - antes[i]! - 1;
    const descanso = (i: number, k: number): Descanso => ({ desde: deNumero(antes[i]! + 1), hasta: deNumero(despues[i + k - 1]! - 1), seguidos: seguidos(i, k), pedir: dias.slice(i, i + k) });
    return { dias, seguidos, descanso };
}

/**
 * El reparto que suma más días de descanso: exactamente `partes` tramos separados por al menos un día de trabajo y con
 * `dias` en total. Programación dinámica sobre los días laborables del año (unos 250): prueba todas las combinaciones.
 */
export function mejorReparto(o: Opciones): Descanso[] | null {
    const { dias, seguidos, descanso } = preparar(o), n = dias.length, total = o.dias, legal = o.diezSeguidos && total >= 10;
    if (total < o.partes || total < 1) return null;
    const NADA = -1, ancho = total + 1, largo = Array.from({ length: total + 1 }, (_, k) => Int16Array.from(dias, (_, i) => (k > 0 && i + k <= n ? seguidos(i, k) : NADA)));
    // mejor[p][falta][i * ancho + d]: lo más que se descansa desde el día i con p tramos y exactamente d días por pedir;
    // `falta` es 1 mientras no haya un tramo de diez. `toma` guarda de cuántos días es el tramo que parte ahí (0: ninguno).
    const vacia = () => new Int16Array((n + 2) * ancho).fill(NADA), nada = vacia(), cero = vacia();
    for (let i = 0; i <= n + 1; i++) cero[i * ancho] = 0;
    const mejor = [[cero, nada]], toma = [[nada, nada]];
    for (let p = 1; p <= o.partes; p++) {
        mejor.push([vacia(), vacia()]); toma.push([vacia(), vacia()]);
        for (const falta of legal ? [0, 1] : [0]) {
            const valor = mejor[p]![falta]!, tramo = toma[p]![falta]!;
            for (let i = n - 1; i >= 0; i--) for (let d = 0; d <= total; d++) {
                let v = valor[(i + 1) * ancho + d]!, elegido = 0;
                for (let k = 1; k <= d && i + k <= n; k++) {
                    const resto = mejor[p - 1]![falta && k < 10 ? 1 : 0]![(i + k + 1) * ancho + d - k]!;
                    if (resto !== NADA && largo[k]![i]! + resto > v) { v = largo[k]![i]! + resto; elegido = k; }
                }
                valor[i * ancho + d] = v; tramo[i * ancho + d] = elegido;
            }
        }
    }
    if (mejor[o.partes]![legal ? 1 : 0]![total] === NADA) return null;
    const plan: Descanso[] = [];
    for (let i = 0, p = o.partes, d = total, falta = legal ? 1 : 0; p > 0;) {
        const k = toma[p]![falta]![i * ancho + d]!;
        if (k === 0) { i++; continue; }
        plan.push(descanso(i, k)); i += k + 1; p--; d -= k; if (k >= 10) falta = 0;
    }
    return plan;
}

/** Los días «sándwich»: laborables con un día libre a cada lado. Pides uno y descansas cuatro o más. */
export function sandwiches(o: Pick<Opciones, "anio" | "region" | "hoy">): Descanso[] {
    const { dias, descanso } = preparar({ ...o, mesDesde: 1, mesHasta: 12 });
    return dias.map((_, i) => descanso(i, 1)).filter((d) => d.desde < d.pedir[0]! && d.hasta > d.pedir[0]!);
}

/** Los fines de semana de tres días o más que salen solos, sin pedir nada. */
export function finesDeSemanaLargos(anio: number, region: Region = "ninguna"): Pick<Descanso, "desde" | "hasta" | "seguidos">[] {
    const { desde: primero, hasta: ultimo, trabaja } = calendario(anio, region), tramos: Pick<Descanso, "desde" | "hasta" | "seguidos">[] = [];
    for (let n = primero; n <= ultimo; n++) {
        if (trabaja(n)) continue;
        let desde = n, hasta = n;
        while (!trabaja(desde - 1)) desde--;
        while (!trabaja(hasta + 1)) hasta++;
        if (hasta - desde >= 2) tramos.push({ desde: deNumero(desde), hasta: deNumero(hasta), seguidos: hasta - desde + 1 });
        n = hasta;
    }
    return tramos;
}

export function proximoFeriado(hoy: string, region: Region = "ninguna"): Feriado {
    const anio = Number(hoy.slice(0, 4));
    return [...feriadosCon(anio, region), ...feriadosCon(anio + 1, region)].find((f) => f.fecha >= hoy)!;
}

/** Calendario iCalendar (RFC 5545) con eventos de día completo: se abre con Google, Apple u Outlook. */
export function calendarioIcs(eventos: { desde: string; hasta: string; titulo: string }[], anio: number): string {
    const plano = (f: string) => f.replaceAll("-", "");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//devnico.cl//Feriados de Chile//ES", "CALSCALE:GREGORIAN",
        ...eventos.flatMap((e) => ["BEGIN:VEVENT", `UID:${e.desde}-${plano(e.hasta)}@devnico.cl`, `DTSTAMP:${anio}0101T000000Z`,
            `DTSTART;VALUE=DATE:${plano(e.desde)}`, `DTEND;VALUE=DATE:${plano(masDias(e.hasta, 1))}`, `SUMMARY:${e.titulo}`, "TRANSP:TRANSPARENT", "END:VEVENT"]),
        "END:VCALENDAR", ""].join("\r\n");
}
