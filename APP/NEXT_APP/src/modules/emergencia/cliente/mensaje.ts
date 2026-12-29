import type { Punto } from "@/lib/ubicacion";
import { diceRadio } from "@/lib/ubicacion";

const n5 = (n: number) => n.toFixed(5), HORA = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Para dictar por teléfono o pegar en cualquier mapa. */
export const coordenadas = (p: { la: number; lo: number }) => `${n5(p.la)}, ${n5(p.lo)}`;
export const mensaje = (p: Punto) => `Estoy en ${coordenadas(p)} (error de unos ${diceRadio(p.m)}), a las ${HORA.format(p.cuando)}. https://www.google.com/maps/search/?api=1&query=${n5(p.la)},${n5(p.lo)}`;

/** El camino a pie en la app de mapas del equipo. Solo lleva el destino: el origen lo pone la app. */
export function haciaPunto(p: { la: number; lo: number }, ua: string): { n: string; url: string }[] {
    const d = `${n5(p.la)},${n5(p.lo)}`, google = { n: "Google Maps", url: `https://www.google.com/maps/dir/?api=1&destination=${d}&travelmode=walking` }, apple = { n: "Apple Maps", url: `https://maps.apple.com/?daddr=${d}&dirflg=w` };
    if (/iPhone|iPad|Macintosh/.test(ua)) return [apple, google];
    return /Android/.test(ua) ? [google, { n: "Otra app", url: `geo:0,0?q=${d}` }] : [google];
}
