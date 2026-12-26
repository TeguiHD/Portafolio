import type { ReactNode } from "react";

/**
 * Los dibujos de las opciones de un juego: trazo de 1,7 sobre una cuadrícula de 24. El bot tiene tres caras (según el nivel)
 * y el ajedrez usa sus piezas, de menor a mayor.
 */
const bot = (cara: ReactNode, antena = "M12 6V3.600") => <><path d={antena} /><circle cx="12" cy="3" r="1" className="gl-lleno" /><rect x="4.500" y="6.500" width="15" height="12.500" rx="4" /><path d="M2.500 11.500v3M21.500 11.500v3" />{cara}</>;
const punto = (x: number, y: number, r = 1.15) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} className="gl-lleno" />;
const barras = (n: number) => <>{[0, 1, 2].map((i) => <rect key={i} x={4 + i * 6} y={15 - i * 4.5} width="4" height={5 + i * 4.500} rx="1.400" className={i < n ? "gl-lleno" : "gl-tenue"} />)}</>;
const dado = (p: [number, number][]) => <><rect x="4" y="4" width="16" height="16" rx="4" />{p.map(([x, y]) => punto(12 + x * 3.7, 12 + y * 3.7, 1.35))}</>;
const peana = <path d="M6.500 20.500h11M8 17.500h8" />;

const GLIFOS = {
    "bot-facil": bot(<>{punto(9, 11.500)}{punto(15, 11.500)}<path d="M8.800 14.800c1.900 1.700 4.500 1.700 6.400 0" /></>, "M12 6c0-1.500 1.500-1.500 1-2.600"),
    "bot-medio": bot(<>{punto(9, 11.800)}{punto(15, 11.800)}<path d="M9 15.500h6" /></>),
    "bot-dificil": bot(<><path d="m7.300 9.800 3.200 1.500M16.700 9.800l-3.200 1.500" />{punto(9.300, 12.700)}{punto(14.700, 12.700)}<path d="M9 16.200c1.700-1.200 4.300-1.200 6 0" /></>),
    persona: <><circle cx="12" cy="8" r="3.800" /><path d="M4.800 20c.6-4 3.400-6 7.200-6s6.600 2 7.200 6" /></>,
    dos: <><circle cx="8.500" cy="8.500" r="3.200" /><path d="M2.500 19.500c.5-3.500 2.800-5.300 6-5.300s5.500 1.800 6 5.300" /><path d="M15 5.600a3.200 3.200 0 0 1 0 5.900M17 14.700c2.500.5 4 2.200 4.500 4.800" /></>,
    enlace: <><path d="M10.200 13.800a4 4 0 0 0 5.700 0l3.300-3.300a4 4 0 0 0-5.700-5.700l-1.200 1.200" /><path d="M13.800 10.200a4 4 0 0 0-5.700 0l-3.300 3.300a4 4 0 0 0 5.700 5.700l1.200-1.200" /></>,
    "nivel-1": barras(1), "nivel-2": barras(2), "nivel-3": barras(3),
    dia: <><rect x="4" y="5.500" width="16" height="14.500" rx="3" /><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4" />{punto(12, 15, 1.700)}</>,
    peon: <><circle cx="12" cy="7.500" r="3" /><path d="M10.500 10.300c0 3-1.200 4.700-2.500 7.200h8c-1.300-2.500-2.500-4.200-2.500-7.200" />{peana}</>,
    caballo: <><path d="M8 17.500c0-4.200 3.700-4.700 3.500-7.500l-3 1.700-1.800-1.900c1-3.300 3.300-5.300 6.300-5.500l.5-1.500 1.200 1.800c2.500 1.600 3 6.700 2.300 12.900" />{punto(11, 7.800, .8)}{peana}</>,
    alfil: <><path d="M12 5c2.800 2.500 3.900 4.500 3.900 6.300 0 1.900-1.400 3.200-3.900 3.200s-3.900-1.300-3.900-3.200C8.100 9.500 9.200 7.500 12 5ZM12 5V3M13.700 8.300l-2.200 2.700M9.800 14.500l-1.300 3M14.200 14.500l1.300 3" />{peana}</>,
    torre: <><path d="M7 4.500v4.200h10V4.500M10.300 4.500v2M13.700 4.500v2M8.500 8.700v8.800M15.500 8.700v8.800" />{peana}</>,
    dama: <><path d="m5 7.500 3 8.500h8l3-8.500-4 3.200-3-5.700-3 5.700-4-3.200Z" />{peana}</>,
    gato: <path d="M9.300 4v16M14.700 4v16M4 9.300h16M4 14.700h16" />,
    infinito: <path d="M12 12c-2.200-3-3.800-4-5.500-4a4 4 0 0 0 0 8c1.700 0 3.300-1 5.500-4Zm0 0c2.200 3 3.800 4 5.500 4a4 4 0 0 0 0-8c-1.700 0-3.300 1-5.500 4Z" />,
    si: <path d="m5 12.500 4.500 4.500L19 7.500" />, no: <path d="M6.500 6.500l11 11M17.500 6.500l-11 11" />,
    abrir: <><path d="M9 11V5.700a1.700 1.700 0 0 1 3.400 0V11l4.600.9a2.300 2.300 0 0 1 1.900 2.700l-.6 3c-.3 1.700-1.500 2.900-3.300 2.900h-2.200c-1.300 0-2.200-.5-3-1.500l-4-5c-.6-.8-.4-1.700.2-2.200s1.500-.4 2.200.2L9 12.800" /></>,
    bandera: <path d="M6 21V3.500M6 4.500h11.500l-2.700 4 2.700 4H6" />,
    ciudad: <path d="M3.500 20.500h17M5.500 20.500V9.500h5v11M10.500 20.500V4.500h7v16M13 8h2M13 11.500h2M13 15h2" />,
    mapa: <path d="M9 4.500 3.500 7v12.500L9 17l6 2.500 5.500-2.500V4.500L15 7 9 4.500ZM9 4.500V17M15 7v12.500" />,
    copiar: <><rect x="8.500" y="8.500" width="12" height="12" rx="3" /><path d="M5.500 15.500h-.300a1.700 1.700 0 0 1-1.700-1.700V5.200a1.700 1.700 0 0 1 1.700-1.700h8.600a1.700 1.700 0 0 1 1.700 1.700v.300" /></>,
    compartir: <path d="M12 15V4M7.500 8 12 3.500 16.500 8M5 13v5a2.500 2.500 0 0 0 2.500 2.500h9A2.500 2.500 0 0 0 19 18v-5" />,
    empezar: <path d="M7.500 4.800v14.400a1 1 0 0 0 1.500.9l11-7.200a1 1 0 0 0 0-1.700L9 3.900a1 1 0 0 0-1.500.9Z" className="gl-lleno" />,
    deshacer: <path d="M8.500 5 4 9.500 8.500 14M4.500 9.500h9.700a5.300 5.300 0 0 1 0 10.600H9" />,
    cacho: <><path d="M6.2 18.5 8 5.8a2 2 0 0 1 2-1.8h4a2 2 0 0 1 2 1.8l1.8 12.7" /><path d="M4.5 18.5h15M7.3 11.5h9.4" /><rect x="10" y="14.2" width="4" height="4.3" rx="1" className="gl-lleno" /></>,
    carta: <><rect x="6" y="3.500" width="12" height="17" rx="2.200" /><path d="M12 8.500c1.800 1.500 3 2.500 3 3.900a1.700 1.700 0 0 1-2.500 1.500l.5 1.800h-2l.5-1.800A1.700 1.700 0 0 1 9 12.400c0-1.400 1.200-2.400 3-3.900Z" className="gl-lleno" /></>,
    cartas: <><path d="M8 6.500V5.200A1.700 1.700 0 0 1 9.700 3.500h9.100a1.700 1.700 0 0 1 1.700 1.700v11.600a1.700 1.700 0 0 1-1.700 1.700h-.800" /><path d="M5.800 8.800V8A1.700 1.700 0 0 1 7.500 6.300h8.200A1.700 1.700 0 0 1 17.400 8v9.800a1.700 1.700 0 0 1-1.700 1.700" /><rect x="3.500" y="9" width="11" height="11.500" rx="1.700" /></>,
    estrella: <path d="m12 4 2.300 5.200 5.700.6-4.300 3.800 1.200 5.600L12 16.300l-4.900 2.900 1.200-5.600L4 9.800l5.700-.6L12 4Z" />,
    equipos: <><circle cx="7" cy="8" r="2.600" /><circle cx="17" cy="8" r="2.600" /><path d="M2.500 18.500c.3-3.300 1.900-5 4.500-5s4.200 1.700 4.500 5M12.500 18.500c.3-3.300 1.900-5 4.500-5s4.200 1.700 4.500 5" /></>,
    "dado-1": dado([[0, 0]]), "dado-2": dado([[-1, -1], [1, 1]]), "dado-3": dado([[-1, -1], [0, 0], [1, 1]]), "dado-4": dado([[-1, -1], [1, -1], [-1, 1], [1, 1]]), "dado-5": dado([[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]),
} satisfies Record<string, ReactNode>;
export type NombreGlifo = keyof typeof GLIFOS;

export function Glifo({ de, lado = 24 }: { de: NombreGlifo; lado?: number }) {
    return <svg className="gl" width={lado} height={lado} viewBox="0 0 24 24" aria-hidden="true" focusable="false">{GLIFOS[de]}</svg>;
}

/** El dibujo de cada opción, por su valor. Un nivel es una cara del bot si se juega contra él y, si no, una altura. */
const DE_VALOR: Record<string, NombreGlifo> = {
    bot: "bot-medio", persona: "persona", solo: "persona", duo: "dos", enlace: "enlace", dia: "dia", libre: "infinito", clasico: "gato", infinito: "infinito",
    si: "si", no: "no", cacho: "cacho", "1": "dado-1", "2": "dado-2", "3": "dado-3", "4": "dado-4", "5": "dado-5", abrir: "abrir", bandera: "bandera", faciles: "ciudad", todas: "mapa", aficionado: "caballo", club: "alfil", maestro: "dama",
    una: "carta", tres: "cartas", chilenas: "estrella", equipo: "equipos",
};
const ESCALA: Record<string, 1 | 2 | 3> = { facil: 1, medio: 2, dificil: 3, imbatible: 3, principiante: 1, intermedio: 2, experto: 3 };
export function glifoDe(valor: string, grupo: string, valores: string[]): NombreGlifo | null {
    if (valores.includes("maestro")) return valor === "principiante" ? "peon" : valor === "experto" ? "torre" : DE_VALOR[valor] ?? null;
    const n = ESCALA[valor]; if (n) return /bot/i.test(grupo) ? (["bot-facil", "bot-medio", "bot-dificil"] as const)[n - 1]! : (`nivel-${n}` as NombreGlifo);
    return DE_VALOR[valor] ?? null;
}
