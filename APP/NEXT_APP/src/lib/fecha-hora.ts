/**
 * Una fecha con su hora, escrita igual por el servidor y por cualquier navegador. Con el formato de cada uno no pasa: «30 de diciembre a las
 * 11:08 a. m.», «30 de diciembre, 11:08 a. m.» o con otro espacio en «a. m.» (Firefox). Cuando el texto del servidor no calza, React bota lo
 * dibujado, lo hace de nuevo y se pierde lo que la persona alcanzó a escribir. Aquí el navegador solo da los números; las palabras son nuestras.
 */
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], CORTOS = MESES.map((m) => m.slice(0, 3));
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
type Cuando = Date | number | string;
/** Sin `zona`, la de Chile. «propia» es la del equipo de quien mira: solo para lo que se dibuja después de que hizo algo. */
interface Zona { zona?: string }
const relojes = new Map<string, Intl.DateTimeFormat>();

function partes(cuando: Cuando, zona = "America/Santiago") {
    const d = new Date(cuando); if (Number.isNaN(d.getTime())) return null;
    let r = relojes.get(zona);
    if (!r) relojes.set(zona, (r = new Intl.DateTimeFormat("en-US", { timeZone: zona === "propia" ? undefined : zona, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })));
    const p = Object.fromEntries(r.formatToParts(d).map((x) => [x.type, x.value])), dos = (x: string | undefined) => (x ?? "").padStart(2, "0"), anio = Number(p.year), mes = Number(p.month) - 1, dia = Number(p.day);
    return { anio, mes, dia, semana: new Date(Date.UTC(anio, mes, dia)).getUTCDay(), hora: `${dos(p.hour)}:${dos(p.minute)}`, segundos: dos(p.second) };
}

/** «11:08», o «11:08:05» con segundos. */
export function horaDe(cuando: Cuando, { zona, segundos }: Zona & { segundos?: boolean } = {}): string {
    const p = partes(cuando, zona); return p ? p.hora + (segundos ? `:${p.segundos}` : "") : "sin hora";
}

/** «30 dic 2026, 11:08», o con el mes largo «30 de diciembre de 2026 a las 11:08». */
export function fechaHora(cuando: Cuando, { mes = "corto", anio = true, semana, segundos, zona }: Zona & { mes?: "corto" | "largo"; anio?: boolean; semana?: boolean; segundos?: boolean } = {}): string {
    const p = partes(cuando, zona); if (!p) return "sin fecha";
    const largo = mes === "largo", dia = largo ? `${p.dia} de ${MESES[p.mes]}${anio ? ` de ${p.anio}` : ""}` : `${p.dia} ${CORTOS[p.mes]}${anio ? ` ${p.anio}` : ""}`;
    return `${semana ? `${DIAS[p.semana]} ` : ""}${dia}${!largo ? "," : p.hora.startsWith("01") ? " a la" : " a las"} ${p.hora}${segundos ? `:${p.segundos}` : ""}`;
}
