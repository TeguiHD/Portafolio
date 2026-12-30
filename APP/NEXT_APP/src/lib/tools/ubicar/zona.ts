/** El borde de un círculo sobre el globo: en el mapa plano sale ovalado lejos del ecuador, como debe ser. Longitudes seguidas, sin saltar en 180°. */
export function borde(la: number, lo: number, km: number, n = 96): [number, number][] {
    const G = Math.PI / 180, d = km / 6371, a = la * G;
    return Array.from({ length: n }, (_, i): [number, number] => {
        const r = (i / n) * 2 * Math.PI, b = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(r));
        return [Math.max(-85, Math.min(85, b / G)), lo + Math.atan2(Math.sin(r) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(b)) / G];
    });
}
/** El acercamiento con que el círculo ocupa unos dos tercios del lado chico del mapa. */
export const acercamiento = (la: number, km: number, lado: number): number => Math.max(1, Math.min(11, Math.log2((0.66 * lado * 40_030 * Math.cos((la * Math.PI) / 180)) / (2 * km * 256))));
