import { useId, type ReactNode } from "react";

/** Un deslizador con su nombre y su valor escrito al lado. `lectura` es el valor como se lee («75 %», «12°»). */
export function Rango({ id, etiqueta, valor, min, max, paso = 1, lectura, extremos, alCambiar }: {
    id?: string; etiqueta: string; valor: number; min: number; max: number; paso?: number; lectura: string; extremos?: [string, string]; alCambiar: (n: number) => void;
}) {
    const propio = useId(), donde = id ?? propio;
    return (
        <div className="mi-rango">
            <div><label className="md-etiqueta" htmlFor={donde}>{etiqueta}</label><output htmlFor={donde}>{lectura}</output></div>
            <input id={donde} type="range" min={min} max={max} step={paso} value={valor} aria-valuetext={lectura} onChange={(e) => alCambiar(Number(e.target.value))} />
            {extremos ? <p aria-hidden="true"><span>{extremos[0]}</span><span>{extremos[1]}</span></p> : null}
        </div>
    );
}

export function CampoColor({ etiqueta, valor, alCambiar, disabled, describe }: { etiqueta: ReactNode; valor: string; alCambiar: (color: string) => void; disabled?: boolean; describe?: string }) {
    return <label className="mi-color"><span>{etiqueta}</span><input type="color" value={valor} disabled={disabled} aria-describedby={describe} onChange={(e) => alCambiar(e.target.value)} /></label>;
}
