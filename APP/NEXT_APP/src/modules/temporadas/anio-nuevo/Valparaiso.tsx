"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { horaChile } from "../calendario";
import { azar } from "../comun";
import { useVentanas } from "../ventanas";

/**
 * Los cerros de Valparaíso en el horizonte del pie, con sus casas de colores colgadas de las laderas; las ventanas
 * siguen la hora de Santiago. De noche (20:00 a 02:00 de Chile) estallan fuegos chicos sobre la bahía, como los del
 * Año Nuevo en el mar de Valparaíso.
 */

const W = 980, BASE = 72;
/** La línea de los cerros: más alta hacia el centro, con lomas. */
const cumbre = (x: number) => 52 - 24 * Math.exp(-(((x - 440) / 300) ** 2)) - 4 * Math.sin(x / 53) - 2 * Math.sin(x / 19);
const COLORES = ["#f87171", "#fbbf24", "#60a5fa", "#34d399", "#f472b6", "#a78bfa", "#fb923c", "#e2e8f0"];

const ESCENA = (() => {
    const r = azar(1231);
    const perfil = Array.from({ length: W / 10 + 1 }, (_, i) => `${i * 10} ${cumbre(i * 10).toFixed(1)}`).join(" L");
    // Casas paradas sobre la ladera, en dos corridas: la de arriba asoma sobre la línea del cerro, como en el plan.
    const casas: { x: number; y: number; w: number; h: number; c: string }[] = [];
    for (let x = 16; x < W - 20; x += 15 + r() * 8) {
        for (let k = 0; k < 2; k++) {
            const w = 8 + r() * 5, h = 7 + r() * 5, base = cumbre(x + w / 2) + 3 + k * 12;
            if (base > BASE - 2 || r() < 0.16) continue;
            casas.push({ x: x + k * 5, y: base - h, w, h, c: COLORES[Math.floor(r() * COLORES.length)] });
        }
    }
    const orden = casas.map((_, i) => i);
    for (let i = orden.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
    return { perfil, casas, orden };
})();

const ESTALLIDOS = [{ x: 250, y: 20, c: "#fcd34d" }, { x: 610, y: 16, c: "#f472b6" }, { x: 820, y: 22, c: "#5eead4" }];

export function Valparaiso({ visible, mover }: { visible: boolean; mover: boolean }) {
    const on = useVentanas(ESCENA.orden, visible, mover);
    const [noche, setNoche] = useState(() => { const h = horaChile(); return h >= 20 || h < 2; });
    useEffect(() => {
        const id = setInterval(() => { const h = horaChile(); setNoche(h >= 20 || h < 2); }, 60_000);
        return () => clearInterval(id);
    }, []);
    return (
        <svg viewBox={`0 0 ${W} ${BASE}`} preserveAspectRatio="xMidYMax slice">
            {mover && noche && ESTALLIDOS.map((e, i) => (
                <g key={i} transform={`translate(${e.x} ${e.y})`}>
                    <g className="estallido" style={{ "--c": e.c, animationDelay: `${i * 1.3}s` } as CSSProperties}>
                        {Array.from({ length: 12 }, (_, k) => {
                            const a = (k / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
                            return <line key={k} x1={(c * 4).toFixed(1)} y1={(s * 4).toFixed(1)} x2={(c * 12).toFixed(1)} y2={(s * 12).toFixed(1)} />;
                        })}
                    </g>
                </g>
            ))}
            <path className="cerros" d={`M0 ${BASE} L${ESCENA.perfil} L${W} ${BASE} Z`} />
            {ESCENA.casas.map((k, i) => (
                <g key={i}>
                    <rect className="casa" x={k.x.toFixed(1)} y={k.y.toFixed(1)} width={k.w.toFixed(1)} height={k.h.toFixed(1)} style={{ "--c": k.c } as CSSProperties} />
                    <path className="techo" d={`M${(k.x - 0.8).toFixed(1)} ${k.y.toFixed(1)} L${(k.x + k.w + 0.8).toFixed(1)} ${(k.y - 2.2).toFixed(1)}`} />
                    <rect className="v" x={(k.x + k.w / 2 - 1.3).toFixed(1)} y={(k.y + 2.2).toFixed(1)} width="2.6" height="3" data-on={on.has(i) ? "" : undefined} />
                </g>
            ))}
        </svg>
    );
}
