/** La fecha de Chile, «2027-04-02»: los juegos del día cambian a medianoche de aquí para todo el mundo. */
export function fechaChile(ms = Date.now()): string {
    const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
    const v = (t: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === t)?.value ?? "";
    return `${v("year").padStart(4, "0")}-${v("month").padStart(2, "0")}-${v("day").padStart(2, "0")}`;
}
