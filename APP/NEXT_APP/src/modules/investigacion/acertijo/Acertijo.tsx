"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sinMovimiento } from "@/lib/movimiento";
import { cruzar, inicial, LLEGADA, resolver, type Estado } from "./rio";

/**
 * El cruce del río de «The Illusion of Thinking», para jugarlo: se eligen las parejas y el tamaño del bote, se suben personas
 * al bote y se cruza. «Ver la solución» usa la misma búsqueda que armó la tabla: o muestra el cruce más corto, o demuestra que
 * no hay ninguno.
 */
const MOTIVOS = {
    vacio: "El bote no cruza vacío: sube a alguien.",
    cupo: "No caben: el bote lleva a menos personas.",
    orilla: "Solo suben quienes están en la orilla del bote.",
    bote: "En el bote, un actor quedaría con un agente ajeno sin el suyo.",
    queda: "En la orilla que se deja, un actor quedaría con un agente ajeno sin el suyo.",
    llega: "Al llegar, un actor quedaría con un agente ajeno sin el suyo.",
} as const;
const nombre = (bit: number, n: number) => (bit < n ? `actor ${bit + 1}` : `agente ${bit - n + 1}`);
const cuantos = (g: number) => { let c = 0; while (g) { g &= g - 1; c++; } return c; };
function quienes(g: number, n: number): string {
    const l: string[] = []; for (let b = 0; b < 2 * n; b++) if (g & (1 << b)) l.push(`el ${nombre(b, n)}`);
    return l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : l[0] ?? "";
}
/** La regla de Apple: bote para 2 hasta tres parejas y para 3 desde cuatro. */
const deApple = (n: number) => (n <= 3 ? 2 : 3);

export function Acertijo() {
    const [n, setN] = useState(3);
    const [k, setK] = useState(2);
    const [e, setE] = useState<Estado>(inicial);
    const [bote, setBote] = useState(0);
    const [historia, setHistoria] = useState<{ e: Estado; g: number }[]>([]);
    const [aviso, setAviso] = useState("");
    const [mostrando, setMostrando] = useState(false);
    const reloj = useRef<number | undefined>(undefined);
    const solucion = useMemo(() => resolver(n, k), [n, k]);
    const llegaron = e.lado === LLEGADA(n);

    const parar = () => { window.clearTimeout(reloj.current); setMostrando(false); };
    useEffect(() => () => window.clearTimeout(reloj.current), []);
    const empezar = (nn = n, kk = k) => { parar(); setN(nn); setK(kk); setE(inicial()); setBote(0); setHistoria([]); setAviso(""); };

    const alternar = (bit: number) => {
        if (mostrando || llegaron) return;
        const aca = e.bote === 0 ? !(e.lado & (1 << bit)) : !!(e.lado & (1 << bit));
        if (!aca) return setAviso("Solo suben quienes están en la orilla del bote.");
        setAviso(""); setBote((b) => b ^ (1 << bit));
    };
    const cruzo = () => {
        const r = cruzar(e, bote, n, k);
        if (!r.ok) return setAviso(r.motivo === "cupo" ? `No caben: el bote lleva a ${k}.` : MOTIVOS[r.motivo]);
        const pasos = historia.length + 1;
        setHistoria((h) => [...h, { e, g: bote }]); setE(r.estado); setBote(0);
        if (r.estado.lado === LLEGADA(n)) setAviso(`Llegaron todos en ${pasos} cruces.${solucion.pasos && pasos > solucion.pasos.length ? ` Se puede en ${solucion.pasos.length}.` : " Es lo mínimo."}`);
        else setAviso("");
    };
    const deshacer = () => { const u = historia.at(-1); if (!u) return; setE(u.e); setBote(0); setHistoria((h) => h.slice(0, -1)); setAviso(""); };
    /** Muestra el cruce más corto paso a paso (o de una vez, si se pidió menos movimiento). */
    const verSolucion = () => {
        parar();
        if (!solucion.pasos) return setAviso(`No tiene solución. La búsqueda recorrió las ${solucion.estados.toLocaleString("es-CL")} situaciones a las que se puede llegar desde el comienzo y en ninguna están todos al otro lado.`);
        const pasos = solucion.pasos, h: { e: Estado; g: number }[] = [];
        let x = inicial();
        const estados = pasos.map((g) => { h.push({ e: x, g }); const r = cruzar(x, g, n, k); if (!r.ok) throw new Error("solución inválida"); x = r.estado; return { e: x, h: [...h] }; });
        setBote(0);
        if (sinMovimiento()) { const u = estados.at(-1)!; setE(u.e); setHistoria(u.h); setAviso(`El cruce más corto: ${pasos.length} viajes.`); return; }
        setE(inicial()); setHistoria([]); setMostrando(true); setAviso(`El cruce más corto: ${pasos.length} viajes.`);
        let i = 0;
        const paso = () => { const s = estados[i++]; setE(s.e); setHistoria(s.h); if (i < estados.length) reloj.current = window.setTimeout(paso, 900); else setMostrando(false); };
        reloj.current = window.setTimeout(paso, 500);
    };

    const fila = (lado: 0 | 1) => {
        const personas: number[] = [];
        for (let b = 0; b < 2 * n; b++) { const enLado = ((e.lado >> b) & 1) === lado; if (enLado && !(bote & (1 << b) && e.bote === lado)) personas.push(b); }
        return personas;
    };
    const ficha = (b: number) => (
        <button key={b} type="button" className="ac-persona" data-tipo={b < n ? "actor" : "agente"} aria-pressed={!!(bote & (1 << b))} onClick={() => alternar(b)}
            disabled={mostrando || llegaron} aria-label={nombre(b, n)}>
            {(b % n) + 1}
        </button>
    );
    const enBote: number[] = []; for (let b = 0; b < 2 * n; b++) if (bote & (1 << b)) enBote.push(b);

    return (
        <div className="ac-juego">
            <div className="ac-controles">
                <label>Parejas
                    <select value={n} onChange={(ev) => empezar(Number(ev.target.value), k)}>{[2, 3, 4, 5, 6].map((x) => <option key={x} value={x}>{x}</option>)}</select>
                </label>
                <label>Caben en el bote
                    <select value={k} onChange={(ev) => empezar(n, Number(ev.target.value))}>{[2, 3, 4].map((x) => <option key={x} value={x}>{x}</option>)}</select>
                </label>
                <p className="ac-regla">{k === deApple(n) ? "Es la versión que usó Apple para este número de parejas." : `Apple usó un bote para ${deApple(n)} con ${n} parejas.`}</p>
            </div>
            <p className="ac-leyenda">
                <span className="ac-persona" data-tipo="actor" aria-hidden="true">1</span> actor
                <span className="ac-persona" data-tipo="agente" aria-hidden="true">1</span> su agente.
                Ningún actor puede estar con un agente ajeno si el suyo no está: ni en las orillas ni en el bote.
            </p>
            <div className="ac-rio" data-bote={e.bote}>
                <div className="ac-orilla" aria-label="Orilla de partida">{fila(0).map(ficha)}</div>
                <div className="ac-agua">
                    <div className="ac-bote" aria-label={`Bote, en la ${e.bote === 0 ? "orilla de partida" : "otra orilla"}`}>
                        {enBote.length ? enBote.map(ficha) : <span className="ac-vacio">bote</span>}
                    </div>
                </div>
                <div className="ac-orilla" aria-label="Otra orilla">{fila(1).map(ficha)}</div>
            </div>
            <div className="ac-acciones">
                <button type="button" className="boton lleno" onClick={cruzo} disabled={mostrando || llegaron}>Cruzar</button>
                <button type="button" className="boton linea" onClick={deshacer} disabled={mostrando || !historia.length}>Deshacer</button>
                <button type="button" className="boton linea" onClick={() => empezar()} disabled={!historia.length && !bote && !mostrando}>Empezar de nuevo</button>
                <button type="button" className="boton linea" onClick={verSolucion} disabled={mostrando}>Ver la solución más corta</button>
            </div>
            <p className="ac-aviso" role="status">{aviso || `${historia.length === 1 ? "Un cruce" : `${historia.length} cruces`}. Toca a quienes suben al bote y cruza.`}</p>
            {historia.length > 0 && (
                <ol className="ac-pasos" aria-label="Cruces hechos">
                    {historia.map((h, i) => <li key={i}>{h.e.bote === 0 ? (cuantos(h.g) > 1 ? "Cruzan" : "Cruza") : (cuantos(h.g) > 1 ? "Vuelven" : "Vuelve")} {quienes(h.g, n)}.</li>)}
                </ol>
            )}
        </div>
    );
}
