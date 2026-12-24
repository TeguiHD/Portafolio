"use client";

import { useState, type ReactNode } from "react";
import { SISTEMAS, type Sistema } from "./datos";
import { Franja } from "./Franja";
import { enHoras, NOCHES, pared, turno, type CualNoche } from "./noche";

/** El experimento de /investigacion/hora: recorrer la noche del cambio, medir un turno y ver qué hace cada sistema con las horas dobles. */
const RONDA = 360;
function dice(cual: CualNoche, real: number): string {
    const n = NOCHES[cual], t = pared(n, real);
    if (cual === "atrasa") return t.startsWith("23") ? (real < n.cambio ? `Son las ${t} por primera vez.` : `Son las ${t} otra vez: a las 24:00 el reloj volvió a las 23:00.`) : real < n.cambio ? "Todavía no cambia nada." : "Esta noche ya duró una hora más.";
    return real < n.cambio ? "Todavía no cambia nada." : `A las 24:00 el reloj saltó a la 01:00. Las 00:${t.slice(3)} no ocurrieron.`;
}
const SUMA = (s: Sistema): ReactNode => (s.suma === null ? "No aplica" : s.otra ? <>1 o 2 horas, según la función</> : s.suma === 60 ? "1 hora" : "2 horas");
const HUECO: Record<Sistema["hueco"], string> = { "01:30": "Pasa a la 01:30", "23:30": "Vuelve a las 23:30", error: "La rechaza", salta: "No corre ese día" };

function Turno({ cual }: { cual: CualNoche }) {
    const [entra, setEntra] = useState("22:00"), [sale, setSale] = useState("06:00"), [vezE, setVezE] = useState(0), [vezS, setVezS] = useState(0), n = NOCHES[cual], ok = /^\d\d:\d\d$/.test(entra) && /^\d\d:\d\d$/.test(sale), t = ok ? turno(n, entra, sale, { entra: vezE, sale: vezS }) : null;
    const vez = (quien: "entra" | "sale", hora: string, v: number, pon: (v: number) => void) => <fieldset><legend>Las {hora} ocurren dos veces. ¿Cuál?</legend><div className="ia-opciones">{["La primera", "La segunda"].map((x, i) => <label key={x}><input type="radio" name={`ho-${quien}`} checked={v === i} onChange={() => pon(i)} /><span>{x}</span></label>)}</div></fieldset>;
    const falta = t && (!t.a.length ? entra : !t.b.length ? sale : null);
    return (
        <div role="group" className="ho-grupo" aria-labelledby="ho-turno">
            <h2 id="ho-turno">¿Cuánto dura un turno esa noche?</h2>
            <div className="ho-horas"><label>Entrada<input type="time" value={entra} onChange={(e) => { setEntra(e.target.value); setVezE(0); }} /></label><label>Salida<input type="time" value={sale} onChange={(e) => { setSale(e.target.value); setVezS(0); }} /></label></div>
            {t && t.a.length > 1 && vez("entra", entra, vezE, setVezE)}{t && t.b.length > 1 && vez("sale", sale, vezS, setVezS)}
            <div className="ho-dura" role="status" data-real={t?.real ?? undefined}>
                {!t ? <p>Pon las dos horas.</p> : falta ? <p>Las {falta} no existen esa noche: el reloj pasa de las 23:59 a la 01:00.</p> : t.real === null ? <p>Así la salida queda antes que la entrada.</p>
                    : <><p><b>{enHoras(t.real)}</b></p>{t.real !== t.resta && <p>Quien resta los relojes anota {enHoras(t.resta)}{t.real > t.resta ? ", y falta una por pagar." : ", y sobra una."}</p>}</>}
            </div>
        </div>
    );
}

export function Hora() {
    const [cual, setCual] = useState<CualNoche>("atrasa"), [real, setReal] = useState(150), n = NOCHES[cual];
    return (
        <div className="hm-experimento ho" data-reloj={pared(n, real)}>
            <div role="group" className="ho-grupo" aria-labelledby="ho-noche">
                <h2 id="ho-noche">La noche del {n.fecha}</h2>
                <fieldset><legend className="ia-oculto">Qué noche</legend><div className="ia-opciones">{([["atrasa", "Cuando se atrasa"], ["adelanta", "Cuando se adelanta"]] as const).map(([k, t]) => <label key={k}><input type="radio" name="ho-cual" checked={cual === k} onChange={() => setCual(k)} /><span>{t}</span></label>)}</div></fieldset>
                <div className="ho-reloj" role="status"><p><b>{pared(n, real)}</b><span>{real < n.cambio ? n.antes : n.despues}</span></p><p>{dice(cual, real)}</p></div>
                <div className="ho-pista"><Franja cual={cual} /><input type="range" min="0" max={RONDA - 5} step="5" value={real} onChange={(e) => setReal(Number(e.target.value))} aria-label="Avanza la noche" aria-valuetext={`${pared(n, real)}, ${dice(cual, real)}`} /></div>
                <p className="hm-nota">Cada cuadro es una hora de verdad. {cual === "atrasa" ? "Entre las 21:00 y las 02:00 pasan seis, aunque el reloj avance cinco." : "Entre las 21:00 y las 04:00 pasan seis, aunque el reloj avance siete."}</p>
            </div>
            <Turno key={cual} cual={cual} />
            <div role="group" className="ho-grupo" aria-labelledby="ho-sistemas">
                <h2 id="ho-sistemas">Lo que hace cada sistema si nadie le avisa</h2>
                <table className="ho-tabla">
                    <thead><tr><th scope="col">Sistema</th><th scope="col">Las 23:30 dobles</th><th scope="col">23:30 más una hora</th><th scope="col">Las 00:30 que no existen</th></tr></thead>
                    <tbody>{SISTEMAS.map((s) => <tr key={s.quien}><th scope="row">{s.quien}</th><td data-t="Las 23:30 dobles" data-raro={s.elige === 2 || undefined}>{s.elige === 1 ? "La primera" : "La segunda"}</td><td data-t="23:30 más una hora" data-raro={s.suma === 120 || undefined}>{SUMA(s)}</td><td data-t="Las 00:30 que no existen" data-raro={s.hueco !== "01:30" || undefined}>{HUECO[s.hueco]}</td></tr>)}</tbody>
                </table>
                <p className="hm-nota">Marcado, lo que se aparta de la mayoría. «Una hora más» cuenta el tiempo de verdad que pasa.</p>
            </div>
        </div>
    );
}
