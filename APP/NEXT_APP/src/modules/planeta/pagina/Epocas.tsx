"use client";

import type { Periodo } from "../lector/lector";
import { conLargo, epocasPara, LARGOS } from "../resumen";
import { periodo, PRIMERO } from "../tiras";

const Elige = ({ de, nombre, vale, opciones, alElegir }: { de: "antes" | "despues"; nombre: string; vale: string; opciones: readonly (readonly [string, string])[]; alElegir: (v: string) => void }) => (
    <span className="pl-elige" data-cual={de}>
        <select aria-label={nombre} value={vale} onChange={(e) => alElegir(e.target.value)}>{opciones.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </span>
);

/** Qué años se comparan, en una línea que se lee. Un enlace puede traer otras épocas: entonces se nombran tal cual. */
export function Epocas({ antes, despues, cierre, alCambiar }: { antes: Periodo; despues: Periodo; cierre: number; alCambiar: (e: [Periodo, Periodo]) => void }) {
    const largo = despues.a - despues.de + 1, ultimos = despues.a === cierre && (LARGOS as readonly number[]).includes(largo), l = epocasPara(antes.a - antes.de + 1 === largo ? largo : 20, despues, PRIMERO), esta = periodo(antes);
    const opciones = (l.some((p) => periodo(p) === esta) ? l : [antes, ...l]).map((p) => [periodo(p), periodo(p)] as const);
    return (
        <p className="pl-epocas">
            <span>Últimos</span>
            <Elige de="despues" nombre="Años que se miran" vale={ultimos ? String(largo) : "otra"} opciones={[...(ultimos ? [] : [["otra", periodo(despues)] as const]), ...LARGOS.map((n) => [String(n), `${n} años`] as const)]} alElegir={(v) => { if (v !== "otra") alCambiar(conLargo(Number(v), antes, cierre, PRIMERO)); }} />
            <span>contra</span>
            <Elige de="antes" nombre="Con qué años se comparan" vale={esta} opciones={opciones} alElegir={(v) => { const [de, a] = v.split("–").map(Number); alCambiar([{ de: de!, a: a! }, despues]); }} />
        </p>
    );
}
