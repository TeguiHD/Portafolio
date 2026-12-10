/** Fechas y montos del amigo secreto, siempre formateados en el servidor (así el navegador muestra lo mismo al hidratar). */
const DIA = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "UTC" });
const DIA_CHILE = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", timeZone: "America/Santiago" });
const HORA_CHILE = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });

/** «2026-12-24» → «24 de diciembre». */
export const fechaLarga = (fecha: string) => DIA.format(new Date(`${fecha}T12:00:00Z`));
/** Un instante → «9 de diciembre a las 21:40», en hora de Chile. */
export const momento = (iso: string) => `${DIA_CHILE.format(new Date(iso))} a las ${HORA_CHILE.format(new Date(iso))}`;
export const pesos = (n: number) => `$${n.toLocaleString("es-CL")}`;
