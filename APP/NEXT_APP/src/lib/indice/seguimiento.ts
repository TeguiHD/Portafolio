/**
 * El correo de las instituciones del índice, medido de nuevo: quién empezó a protegerse y quién dejó de hacerlo.
 * Sin imports de datos: los recibe, para que la prueba también pueda armarlos.
 */
export type Politica = "" | "none" | "quarantine" | "reject";
export interface MedicionCorreo { antes: string; despues: string; dominios: [dominio: string, antes: Politica, despues: Politica][] }

/** Protege quien pide apartar («quarantine») o rechazar («reject») los correos falsos. Con «none» solo se informa. */
export const protege = (p: Politica) => p === "quarantine" || p === "reject";

export function seguimiento({ dominios }: MedicionCorreo) {
    const nombres = (f: (a: Politica, b: Politica) => boolean) => dominios.filter(([, a, b]) => f(a, b)).map(([d]) => d);
    return {
        total: dominios.length,
        antes: dominios.filter(([, a]) => protege(a)).length,
        despues: dominios.filter(([, , b]) => protege(b)).length,
        ganaron: nombres((a, b) => !protege(a) && protege(b)),
        perdieron: nombres((a, b) => protege(a) && !protege(b)),
    };
}

const dia = (f: string) => new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${f}T00:00:00Z`));
const dominios = (n: number) => `${n} ${n === 1 ? "dominio" : "dominios"}`;
/** El titular, su explicación y la frase para citar. Ninguna cifra se escribe a mano. */
export function textosSeguimiento(m: MedicionCorreo, url: string) {
    const s = seguimiento(m), igual = s.antes === s.despues;
    const titular = igual ? "En un mes, la protección del correo público no avanzó" : `En un mes, ${s.despues > s.antes ? "más" : "menos"} dominios públicos protegen su correo`;
    const cifras = `${s.despues} de ${s.total} dominios de instituciones públicas y universidades piden apartar o rechazar los correos falsos; el ${dia(m.antes)} ${igual ? "también eran" : "eran"} ${s.antes}`;
    return {
        ...s, titular, fecha: dia(m.despues),
        explica: `El ${dia(m.despues)} volví a leer el registro de los mismos ${s.total} dominios. ${igual ? `Siguen siendo ${s.despues} los que piden apartar o rechazar los correos falsos, igual que el ${dia(m.antes)}` : `Ahora ${s.despues} piden apartar o rechazar los correos falsos, y el ${dia(m.antes)} eran ${s.antes}`}: ${dominios(s.ganaron.length)} empezaron a hacerlo (${s.ganaron.join(" y ")}) y ${s.perdieron.length} dejaron de hacerlo.`,
        cita: `${cifras}: ${s.ganaron.length} empezaron a hacerlo y ${s.perdieron.length} dejaron de hacerlo. Fuente: Índice de la Web Chilena, devnico.cl. ${url}`,
    };
}

/** El CSV abierto de la comparación: un dominio por fila. */
export function csvSeguimiento(m: MedicionCorreo): string {
    const v = (p: Politica) => p || "sin registro";
    return `dominio,dmarc_${m.antes},dmarc_${m.despues}\r\n${m.dominios.map(([d, a, b]) => `${d},${v(a)},${v(b)}`).join("\r\n")}\r\n`;
}
