"use client";

import { azar } from "../comun";
import { useVentanas } from "../ventanas";

/**
 * El pueblito nevado del horizonte del pie: casas con nieve en los techos y humo en las chimeneas, pinos y una iglesia
 * con su estrella. Las ventanas siguen la hora de Santiago (ventanas.ts).
 */

const W = 980, SUELO = 64;

interface Casa { x: number; w: number; h: number; t: number; chimenea: boolean }
interface Ventana { x: number; y: number; w: number; h: number; siempre?: boolean }

/** La escena, siempre igual (semilla fija): la armo una vez al cargar el módulo. */
const ESCENA = (() => {
    const r = azar(2412);
    const casas: Casa[] = [], pinos: { x: number; h: number }[] = [];
    const centro = W / 2;
    let x = 16;
    while (x < W - 34) {
        if (x > centro - 70 && x < centro + 40) { x = centro + 40; continue; }
        if (r() < 0.36) { const h = 16 + r() * 18; pinos.push({ x: x + 8, h }); x += 16 + r() * 10; continue; }
        const w = 30 + r() * 26, h = 14 + r() * 12, t = 9 + r() * 6;
        casas.push({ x, w, h, t, chimenea: r() < 0.35 });
        x += w + 9 + r() * 14;
    }
    const ventanas: Ventana[] = [];
    for (const c of casas) {
        const cols = Math.max(1, Math.min(3, Math.floor((c.w - 6) / 12))), filas = c.h > 22 ? 2 : 1, celda = c.w / cols;
        for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) ventanas.push({ x: c.x + celda * k + celda / 2 - 2.5, y: SUELO - c.h + 4 + f * 9, w: 5, h: 6 });
    }
    // La iglesia: dos ventanas altas y un rosetón, siempre con luz.
    ventanas.push({ x: centro - 14, y: SUELO - 19, w: 4, h: 9, siempre: true }, { x: centro + 10, y: SUELO - 19, w: 4, h: 9, siempre: true }, { x: centro - 2.5, y: SUELO - 39, w: 5, h: 5, siempre: true });
    // Orden en que se encienden: al azar, también fijo.
    const orden = ventanas.map((_, i) => i).filter((i) => !ventanas[i].siempre);
    for (let i = orden.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
    return { casas, pinos, ventanas, orden, centro };
})();

export function Pueblito({ visible, mover }: { visible: boolean; mover: boolean }) {
    const on = useVentanas(ESCENA.orden, visible, mover);
    const { casas, pinos, ventanas, centro: c } = ESCENA;
    return (
        <svg viewBox={`0 0 ${W} 72`} preserveAspectRatio="xMidYMax slice">
            <path className="suelo-nevado" d={`M0 ${SUELO + 2} Q ${W / 4} ${SUELO - 3} ${W / 2} ${SUELO + 1} T ${W} ${SUELO} V72 H0Z`} />
            {pinos.map((p, i) => {
                const a = SUELO - p.h, m1 = a + p.h * 0.42, m2 = a + p.h * 0.8;
                return (
                    <g key={`p${i}`} className="pino">
                        <path d={`M${p.x} ${a} L${p.x + 6} ${m1} H${p.x + 3} L${p.x + 8.5} ${m2} H${p.x + 1.6} V${SUELO} H${p.x - 1.6} V${m2} H${p.x - 8.5} L${p.x - 3} ${m1} H${p.x - 6} Z`} />
                        <path className="nieve-pino" d={`M${p.x} ${a} L${p.x + 2.6} ${a + p.h * 0.18} H${p.x - 2.6} Z`} />
                    </g>
                );
            })}
            {casas.map((k, i) => {
                const techo = SUELO - k.h, cumbre = techo - k.t, chx = k.x + k.w * 0.72;
                return (
                    <g key={`c${i}`} className="casa">
                        {k.chimenea && <rect x={chx} y={cumbre + k.t * 0.25} width="5" height={k.t * 0.75} />}
                        {k.chimenea && (
                            <g className="humo">
                                <circle cx={chx + 2.5} cy={cumbre + k.t * 0.2} r="1.6" /><circle cx={chx + 2.5} cy={cumbre + k.t * 0.2} r="1.6" /><circle cx={chx + 2.5} cy={cumbre + k.t * 0.2} r="1.6" />
                            </g>
                        )}
                        <rect x={k.x} y={techo} width={k.w} height={k.h} />
                        <path d={`M${k.x - 3} ${techo} L${k.x + k.w / 2} ${cumbre} L${k.x + k.w + 3} ${techo} Z`} />
                        <path className="nieve-techo" d={`M${k.x - 3} ${techo} L${k.x + k.w / 2} ${cumbre} L${k.x + k.w + 3} ${techo}`} />
                    </g>
                );
            })}
            <g className="iglesia">
                <rect x={c - 22} y={SUELO - 26} width="44" height="26" />
                <path d={`M${c - 25} ${SUELO - 26} L${c} ${SUELO - 37} L${c + 25} ${SUELO - 26} Z`} />
                <rect x={c - 7} y={SUELO - 44} width="14" height="20" />
                <path d={`M${c - 9} ${SUELO - 44} L${c} ${SUELO - 55} L${c + 9} ${SUELO - 44} Z`} />
                <path className="nieve-techo" d={`M${c - 25} ${SUELO - 26} L${c - 7} ${SUELO - 33.9} M${c + 7} ${SUELO - 33.9} L${c + 25} ${SUELO - 26} M${c - 9} ${SUELO - 44} L${c} ${SUELO - 55} L${c + 9} ${SUELO - 44}`} />
                <path className="estrella" d={`M${c} ${SUELO - 63} l1.3 2.9 3.1.3-2.4 2 .8 3.1L${c} ${SUELO - 53.1}l-2.8 1.6.8-3.1-2.4-2 3.1-.3Z`} />
            </g>
            {ventanas.map((v, i) => (
                <rect key={`v${i}`} className="v" x={v.x.toFixed(1)} y={v.y.toFixed(1)} width={v.w} height={v.h} rx="1" data-on={v.siempre || on.has(i) ? "" : undefined} />
            ))}
        </svg>
    );
}
