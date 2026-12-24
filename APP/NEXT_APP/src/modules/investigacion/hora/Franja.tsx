import { NOCHES, pared, type CualNoche } from "./noche";

/** Las seis horas reales de la noche del cambio, cada una con lo que marca el reloj. La que se repite va marcada; la que falta es un corte. */
export function Franja({ cual }: { cual: CualNoche }) {
    const n = NOCHES[cual], horas = Array.from({ length: 6 }, (_, i) => ({ i, t: pared(n, i * 60).slice(0, 2) }));
    return <ol className="ho-franja" data-cual={cual} aria-hidden="true">{horas.map(({ i, t }) => <li key={i} data-doble={(cual === "atrasa" && t === "23") || undefined} data-corte={(cual === "adelanta" && i === 3) || undefined}>{t}</li>)}</ol>;
}
