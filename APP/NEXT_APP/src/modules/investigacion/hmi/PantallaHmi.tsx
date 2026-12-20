import type { Pantalla } from "./ensayo";
import { caudales, type IdAlarma, type Mundo } from "./planta";
import { ALARMAS, enPalabras, litros, porciento, posicion } from "./textos";

/**
 * La misma pantalla industrial con dos formas de usar el color. Lo único que cambia entre A y B es el tono de lo que está
 * normal, con luminancias parejas: forma, textos, posiciones y alarmas son idénticos.
 */
const COLORES: Record<Pantalla, { agua: string; bomba: string; valvula: string }> = {
    A: { agua: "#006fa6", bomba: "#117646", valvula: "#794d99" },
    B: { agua: "#696969", bomba: "#676767", valvula: "#606060" },
};
const FONDO = "#dedede", TINTA = "#222222", QUIETO = "#f4f4f4", ALARMA = "#a51b17";
/** Marco de cada equipo y centro de su aviso. */
const LUGAR: Record<IdAlarma, { caja: [number, number, number, number]; aviso: [number, number] }> = {
    "falla-bomba": { caja: [26, 74, 108, 138], aviso: [86, 240] },
    "nivel-alto": { caja: [198, 30, 154, 284], aviso: [275, 344] },
    "nivel-bajo": { caja: [198, 30, 154, 284], aviso: [275, 344] },
    "falla-valvula": { caja: [372, 206, 124, 116], aviso: [428, 344] },
};

export function PantallaHmi({ mundo, pantalla }: { mundo: Mundo; pantalla: Pantalla }) {
    const { planta: p, alarmas } = mundo, c = COLORES[pantalla], q = caudales(p);
    const alto = 2 * Math.max(0, Math.min(100, p.lectura)), abierta = p.apertura > 0.005;
    const avisos = (Object.keys(LUGAR) as IdAlarma[]).filter((id) => alarmas[id].estado !== "normal");
    const tubo = (lleno: boolean) => ({ stroke: lleno ? c.agua : "#9a9a9a", strokeWidth: 9, fill: "none" });
    return (
        <svg className="hm-pantalla" viewBox="0 0 520 370" role="img" aria-label={enPalabras(mundo)} data-pantalla={pantalla} data-avisos={avisos.join(" ") || undefined}>
            <rect width="520" height="370" fill={FONDO} />
            <path d="M114 120H214" {...tubo(q.entrada > 0.05)} />
            <path d="M336 250H392M456 250H512" {...tubo(q.salida > 0.05)} />

            <circle cx="80" cy="120" r="33" fill={p.marcha ? c.bomba : QUIETO} stroke={TINTA} strokeWidth="2.5" />
            <path d="M66 101 103 120 66 139Z" fill={p.marcha ? "#fff" : "none"} stroke={p.marcha ? "#fff" : TINTA} strokeWidth="2.5" strokeLinejoin="round" />

            <rect x="210" y="70" width="130" height="200" fill={QUIETO} />
            <rect x="210" y={270 - alto} width="130" height={alto} fill={c.agua} />
            <path d="M210 62V270H340V62" fill="none" stroke={TINTA} strokeWidth="3.5" />
            {/* Las marcas de los límites, iguales en las dos pantallas. */}
            <path d="M340 140h9M340 200h9" stroke={TINTA} strokeWidth="2.5" />

            <path d="M392 228 456 272V228L392 272Z" fill={abierta ? c.valvula : QUIETO} stroke={TINTA} strokeWidth="2.5" strokeLinejoin="round" />

            <g fill={TINTA} fontSize="17" textAnchor="middle">
                <text x="80" y="178" fontWeight="650">P-101</text>
                <text x="80" y="200">{p.marcha ? "En marcha" : "Detenida"}</text>
                <text x="162" y="106">{litros(q.entrada)}</text>
                <text x="275" y="50" fontWeight="650">TK-101</text>
                <text x="275" y="304" fontSize="31" fontWeight="700">{porciento(p.lectura)}</text>
                <text x="424" y="294" fontWeight="650">XV-101</text>
                <text x="424" y="315">{posicion(p.apertura)}</text>
                <text x="470" y="216">{litros(q.salida)}</text>
            </g>

            {avisos.map((id) => {
                const { caja: [x, y, w, h], aviso: [ax, ay] } = LUGAR[id], nombre = ALARMAS[id].nombre, ancho = nombre.length * 9.1 + 40;
                return (
                    <g key={id}>
                        <rect x={x} y={y} width={w} height={h} rx="6" fill="none" stroke={ALARMA} strokeWidth="5" />
                        <rect x={ax - ancho / 2} y={ay - 16} width={ancho} height="32" rx="4" fill={ALARMA} />
                        <path d={`M${ax - ancho / 2 + 18} ${ay - 10}l11 19h-22Z`} fill="#fff" />
                        <path d={`M${ax - ancho / 2 + 18} ${ay - 4}v6m0 2.6v1.6`} stroke={ALARMA} strokeWidth="2.6" />
                        <text x={ax + 14} y={ay + 6} fill="#fff" fontSize="17" fontWeight="700" textAnchor="middle">{nombre}</text>
                    </g>
                );
            })}
        </svg>
    );
}
