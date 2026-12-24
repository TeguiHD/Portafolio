/** Cómo se ordena y se cuenta «Hoy». Puro, para probarlo sin base de datos. */
export interface Pendiente { titulo: string; detalle: string; href: string; tono: "acento" | "aviso" | "suave"; accion: string; /** Días que faltan (negativo si ya pasó); sin fecha, nada. */ dias?: number }

const PESO: Record<Pendiente["tono"], number> = { aviso: 0, acento: 1, suave: 2 };

/** Lo urgente primero; dentro de cada tono, lo que vence antes. Lo que no tiene fecha queda después de lo que sí. */
export const orden = (l: readonly Pendiente[]): Pendiente[] => [...l].sort((a, b) => PESO[a.tono] - PESO[b.tono] || (a.dias ?? 999) - (b.dias ?? 999));

/** «2 propuestas esperan firma, un cobro por vencer y 3 cosas más.»: tres partes como mucho, el resto se cuenta. */
export function resumen(n: { propuestas: number; mensajes: number; cobros: number; postulaciones: number; pagos: number; incidentes: number }): string {
    const TEXTOS: [number, string, string][] = [
        [n.incidentes, "un incidente grave sin revisar", "incidentes graves sin revisar"], [n.propuestas, "una propuesta espera firma", "propuestas esperan firma"],
        [n.mensajes, "un mensaje sin leer", "mensajes sin leer"], [n.postulaciones, "un paso de postulación esta semana", "pasos de postulación esta semana"],
        [n.cobros, "un cobro por vencer", "cobros por vencer"], [n.pagos, "una cuenta por pagar", "cuentas por pagar"],
    ];
    const hay = TEXTOS.filter(([c]) => c > 0), partes = hay.slice(0, 3).map(([c, uno, varios]) => (c === 1 ? uno : `${c.toLocaleString("es-CL")} ${varios}`));
    if (!partes.length) return "Nada pendiente por ahora.";
    const resto = hay.slice(3).reduce((s, [c]) => s + c, 0);
    if (resto) partes.push(resto === 1 ? "una cosa más" : `${resto.toLocaleString("es-CL")} cosas más`);
    const frase = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0]!;
    return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`;
}
