/** El dibujo de cada cosa, el mismo en su filtro, en la lista y en el mapa: el filtro es la leyenda. En una caja de 24. */
export const GLIFOS = {
    todo: { d: "M4 6h16M4 12h11M4 18h7" },
    fuego: { d: "M12.6 2c.5 3.500-1.300 5.300-3.100 7.300C7.700 11.300 6 13.200 6 16a6.200 6.200 0 0 0 12.400 0c0-2.300-1-4.200-2.200-5.900-.3 1.400-1 2.300-2.100 2.900.5-4.400-.2-8.300-1.500-11z", lleno: true },
    viento: { d: "M3 9h11.500a3 3 0 1 0-3-3M3 14h15.500a3 3 0 1 1-3 3M3 19h7" },
    temperatura: { d: "M10 13.500V5a2 2 0 1 1 4 0v8.500a4.200 4.200 0 1 1-4 0zM12 9v8" },
    lluvia: { d: "M7 14.500A4.200 4.200 0 0 1 7.500 6 5.600 5.600 0 0 1 18 7.800a3.500 3.500 0 0 1-.8 6.700M8.500 17.500l-1 3.500M13 17.500l-1 3.500M17.500 17.500l-1 3.500" },
    aire: { d: "M8 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17.500 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM16.500 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.500 16.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", lleno: true },
    luz: { d: "M13.500 2 5 13.500h5.500L9.500 22 19 10h-6z", lleno: true },
    aeropuertos: { d: "M21 15.500v-2l-7.500-4.700V3.500a1.500 1.500 0 0 0-3 0v5.300L3 13.500v2l7.500-2.300v5L8.500 19.700V21.200l3.500-1 3.500 1v-1.500l-2-1.500v-5z", lleno: true },
    rios: { d: "M2 8c2.300-2.400 4.300-2.400 6.600 0s4.500 2.400 6.800 0 4.300-2.400 6.600 0M2 16c2.300-2.400 4.300-2.400 6.600 0s4.500 2.400 6.800 0 4.300-2.400 6.600 0" },
    agua: { d: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9" },
    pozos: { d: "M12 2.500c3.800 4.600 6.500 8 6.500 11.400a6.500 6.500 0 0 1-13 0c0-3.400 2.700-6.800 6.500-11.400z", lleno: true },
    radiacion: { d: "M10.2 9.4L7 3.9A10 10 0 0 1 17 3.9L13.9 9.4A3.700 3.700 0 0 0 10.2 9.4zM15.7 12.6L22 12.6A10 10 0 0 1 17 21.3L13.9 15.8A3.700 3.700 0 0 0 15.7 12.6zM10.2 15.8L7 21.3A10 10 0 0 1 2 12.6L8.3 12.6A3.700 3.700 0 0 0 10.2 15.8zM12 10.600a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", lleno: true },
    vertidos: { d: "M2.500 5.500h9a5.500 5.500 0 0 1 5.500 5.500v1M2.500 11h7.500a1 1 0 0 1 1 1M9.500 12.500h9M12 16.500v2.500M16 16.500v4.500" },
    paisaje: { d: "M2.500 19 9 7.500l4.500 8 2.500-4.500 5.500 8z" },
    sismos: { d: "M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z" },
    graves: { d: "M12 2.500 21.500 12 12 21.500 2.500 12z", lleno: true },
    relaves: { d: "M4 4h16v16H4z", lleno: true },
    solar: { d: "M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100" },
    cortes: { d: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM6.500 10.200h11v3.600h-11z", lleno: true },
} as const satisfies Record<string, { d: string; lleno?: true }>;
export type Glifo = keyof typeof GLIFOS;

const hechos = new Map<Glifo, Path2D>();
/** En el canvas, centrado en `x, y`. */
export function dibuja(c: CanvasRenderingContext2D, g: Glifo, x: number, y: number, lado: number, color: string): void {
    let p = hechos.get(g);
    if (!p) hechos.set(g, (p = new Path2D(GLIFOS[g].d)));
    c.save(); c.translate(x - lado / 2, y - lado / 2); c.scale(lado / 24, lado / 24);
    if ("lleno" in GLIFOS[g]) { c.fillStyle = color; c.fill(p, "evenodd"); } else { c.strokeStyle = color; c.lineWidth = 2.6; c.lineCap = c.lineJoin = "round"; c.stroke(p); }
    c.restore();
}
