"use client";

import { useEffect, useMemo, useState } from "react";
import { sinCortes } from "@/lib/sin-cortes";
import type { Lugar } from "../lugares";
import { casillas, cuadroDe, leeCuadro, teselasDe, type Tesela } from "../paisaje/celdas";
import { anios, cercanos, cuadroGrande, dice, type Dicho } from "../paisaje/resumen";
import { traeTodas } from "../paisaje/trae";
import { Fotos } from "./Fotos";

/** El punto que se mira: el de la persona si lo dio, que no sale del equipo. */
export const puntoDe = (l: Lugar): [number, number] => l.cerca ?? [l.lat, l.lon];

/** Si cambió el lugar. `en`: null fuera de Chile, donde no hay mapa. */
export function usePaisaje(en: Lugar | null) {
    const [x, setX] = useState<{ de: Lugar; dicho: Dicho } | null>(null), [falla, setFalla] = useState<Lugar | null>(null), [intento, setIntento] = useState(0);
    useEffect(() => {
        if (!en) return;
        let vivo = true;
        const l = casillas(cuadroDe(...puntoDe(en)));
        traeTodas(teselasDe(l)).then((t) => { if (vivo) { setX({ de: en, dicho: dice(leeCuadro(l, t)) }); setFalla(null); } }, () => { if (vivo) setFalla(en); });
        return () => { vivo = false; };
    }, [en, intento]);
    return { dicho: x && x.de === en ? x.dicho : null, falla: !!en && falla === en, deNuevo: () => { setFalla(null); setIntento((n) => n + 1); } };
}

/** Lo que se abre bajo «Paisaje»: si cambió, las dos fotos para verlo, y dónde más mirar. */
export function Paisaje({ en, nombre, dicho, falla, deNuevo, ir }: { en: Lugar; nombre: string; dicho: Dicho | null; falla: boolean; deNuevo: () => void; /** El enlace a otro punto, con lo demás igual. */ ir: (lat: number, lon: number) => string }) {
    const [lat, lon] = puntoDe(en), [cerca, setCerca] = useState<ReadonlyMap<string, Tesela | null> | null>(null), hay = !!dicho && dicho.cambio !== null;
    useEffect(() => {
        if (!hay) return;
        let vivo = true;
        // Sin esto la lista no sale, y lo demás se ve igual.
        traeTodas(teselasDe(casillas(cuadroGrande(lat, lon)))).then((t) => { if (vivo) setCerca(t); }, () => {});
        return () => { vivo = false; };
    }, [hay, lat, lon]);
    const lista = useMemo(() => (cerca ? cercanos(lat, lon, cerca) : []), [cerca, lat, lon]);
    if (falla) return <p>No se pudo bajar el mapa de cambios. <button type="button" className="mp-mas" onClick={deNuevo}>Volver a intentar</button></p>;
    if (!dicho) return <div className="pl-espera" aria-hidden="true" />;
    if (dicho.cambio === null) return <p>Aquí no hay datos. El mapa cubre Chile continental.</p>;
    const lapso = anios(dicho), frase = dicho.cambio === "si" ? `Lo marcado en el mapa cambió ${dicho.de === dicho.a ? `cerca de ${lapso}` : `entre ${dicho.de} y ${dicho.a}`}.` : dicho.cambio === "quizas" ? "A un kilómetro a la redonda hay señales de cambio, pero débiles. Puede que en las fotos no se note." : "A un kilómetro a la redonda no se ve un cambio que dure desde 2017. Uno de menos de 10 hectáreas no se nota a esta escala.";
    return (
        <div className="pl-paisaje">
            <p>{sinCortes(frase)}{dicho.campo && " Aquí hay cultivos: cambiar de siembra también puede salir como cambio."}</p>
            <Fotos key={`${en.lat},${en.lon}`} en={{ lat, lon }} nombre={nombre} suya={!!en.cerca} />
            {lista.length > 0 && <>
                <h3>Lo que más cambió cerca</h3>
                <ul className="pl-cerca">{lista.map((c) => <li key={`${c.lat},${c.lon}`}><a href={ir(c.lat, c.lon)}><span>A {Math.round(c.km)}&nbsp;km {c.hacia}</span><span>{anios(c)}</span></a></li>)}</ul>
            </>}
            <details className="pl-creer"><summary>Google AlphaEarth y Sentinel-2, de 2017 a 2025. Cuánto creerle</summary><ul>
                <li>Una IA de Google resume lo que vieron los satélites cada año. Otra, hecha para este sitio, aprendió con registros oficiales a separar un cambio que dura de un año seco.</li>
                <li>Se probó en 438 lugares que no conocía. De 277 con un cambio registrado de 10&nbsp;hectáreas o más, en 206 dijo «cambió», en 53 «quizás» y en 18 no vio nada. De 161 sin ningún cambio registrado, en 6 dijo «cambió» y en 16 «quizás».</li>
                <li>En ciudad se le escapa más: de 49&nbsp;lugares con cambios vio 32. De 43&nbsp;quietos, en 3 dijo «cambió».</li>
                <li>En 90 de 100&nbsp;lugares de «Lo que más cambió cerca», el cambio se ve en las fotos. Esto y lo de las ciudades lo juzgaron otras IA, y no personas, sin saber qué decía el mapa.</li>
                <li>En campos de cultivo duda más: de 12&nbsp;quietos, en 6 dijo «quizás» y en uno «cambió».</li>
                <li>No dice qué cambió: en la prueba acertó menos de lo que se pedía. Para eso están las fotos.</li>
                <li>El mapa se marca en cuadritos de 160&nbsp;metros. De cada 100 marcados, 93 cambiaron de verdad; de cada 100 que cambiaron, marca 61. El año puede errar en uno.</li>
            </ul></details>
        </div>
    );
}
