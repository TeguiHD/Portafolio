"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { aEnlace, balances, deEnlace, LIMITES, transferencias, type Cuenta, type Gasto, type Persona } from "@/lib/tools/dividir-gastos";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";
import "./gastos.css";

const SLUG = "dividir-gastos", CLAVE = "gastos:cuenta";
const pesos = (n: number) => `$${n.toLocaleString("es-CL")}`;
const lista = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : n[0] ?? "");
const persona = (id: string, nombre: string, partes = 1): Persona => ({ id, nombre, partes });
const EJEMPLO: Cuenta = {
    personas: [persona("p0", "Ana"), persona("p1", "Beto"), persona("p2", "Caro"), persona("p3", "Diego")],
    gastos: [
        { id: "g0", que: "Cabaña", monto: 120_000, pago: "p0", entre: ["p0", "p1", "p2", "p3"] },
        { id: "g1", que: "Asado", monto: 46_000, pago: "p1", entre: ["p0", "p1", "p2", "p3"] },
        { id: "g2", que: "Bencina", monto: 28_000, pago: "p2", entre: ["p0", "p1", "p2"] },
    ],
};
const VACIA: Cuenta = { personas: [persona("p0", ""), persona("p1", "")], gastos: [{ id: "g0", que: "", monto: 0, pago: "p0", entre: ["p0", "p1"] }] };

/** El siguiente id libre: el número más alto más uno (los que se borran no se repiten). */
const siguiente = (letra: string, usados: { id: string }[]) => `${letra}${Math.max(-1, ...usados.map((x) => Number(x.id.slice(1)) || 0)) + 1}`;

function leerGuardada(): Cuenta | null {
    try { const t = localStorage.getItem(CLAVE); return t ? deEnlace(t) : null; } catch { return null; }
}

/** Dividir gastos: quién puso qué, y con las menos transferencias quedan todos a mano (src/lib/tools/dividir-gastos.ts). */
export function DividirGastos() {
    const [c, setC] = useState<Cuenta>(EJEMPLO), [deOtro, setDeOtro] = useState(false), [tocada, setTocada] = useState(false);
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG), [puedeCompartir, setPuedeCompartir] = useState(false);
    const nuevo = useRef<string | null>(null), raiz = useRef<HTMLDivElement>(null);

    // Al abrir: la cuenta del enlace si viene una; si no, la que quedó guardada en este equipo.
    useEffect(() => {
        const abrir = () => {
            const m = /^#c=([\w-]+)$/.exec(location.hash), llega = m ? deEnlace(m[1]!) : null;
            if (m) history.replaceState(history.state, "", location.pathname + location.search);
            if (llega) { setC(llega); setDeOtro(true); setTocada(false); return; }
            const mia = leerGuardada(); if (mia && !m) { setC(mia); setTocada(true); }
        };
        abrir(); setPuedeCompartir(typeof navigator.share === "function"); window.addEventListener("hashchange", abrir);
        return () => window.removeEventListener("hashchange", abrir);
    }, []);
    useEffect(() => { if (tocada) try { localStorage.setItem(CLAVE, aEnlace(c)); } catch { /* sin almacenamiento: la cuenta sigue en pantalla */ } }, [c, tocada]);
    // El campo que se acaba de agregar toma el foco.
    useEffect(() => { if (!nuevo.current) return; raiz.current?.querySelector<HTMLInputElement>(`#${nuevo.current}`)?.focus(); nuevo.current = null; });

    const cambiar = (x: Cuenta) => { setC(x); setTocada(true); setDeOtro(false); };
    const editarPersona = (id: string, p: Partial<Persona>) => cambiar({ ...c, personas: c.personas.map((x) => (x.id === id ? { ...x, ...p } : x)) });
    const editarGasto = (id: string, g: Partial<Gasto>) => cambiar({ ...c, gastos: c.gastos.map((x) => (x.id === id ? { ...x, ...g } : x)) });
    const agregarPersona = () => {
        const id = siguiente("p", c.personas), antes = c.personas.map((p) => p.id); nuevo.current = `dg-n-${id}`;
        // Quien llega entra en los gastos que eran de todos.
        cambiar({ personas: [...c.personas, persona(id, "")], gastos: c.gastos.map((g) => (antes.every((a) => g.entre.includes(a)) ? { ...g, entre: [...g.entre, id] } : g)) });
    };
    const quitarPersona = (id: string) => {
        const personas = c.personas.filter((p) => p.id !== id);
        cambiar({ personas, gastos: c.gastos.map((g) => ({ ...g, pago: g.pago === id ? personas[0]!.id : g.pago, entre: g.entre.filter((e) => e !== id) })) });
    };
    const agregarGasto = () => { const id = siguiente("g", c.gastos); nuevo.current = `dg-q-${id}`; cambiar({ ...c, gastos: [...c.gastos, { id, que: "", monto: 0, pago: c.gastos.at(-1)?.pago ?? c.personas[0]!.id, entre: c.personas.map((p) => p.id) }] }); };

    const nombre = useMemo(() => { const m = new Map(c.personas.map((p, i) => [p.id, p.nombre.trim() || `Persona ${i + 1}`])); return (id: string) => m.get(id) ?? ""; }, [c.personas]);
    const saldos = useMemo(() => balances(c), [c]), pagos = useMemo(() => transferencias(saldos), [saldos]), total = saldos.reduce((s, b) => s + b.pago, 0), mayor = Math.max(1, ...saldos.map((b) => Math.abs(b.saldo)));
    const sinNadie = c.gastos.filter((g) => g.monto > 0 && !g.entre.length);
    const texto = [`Gastamos ${pesos(total)}.`, ...(pagos.length ? pagos.map((p) => `${nombre(p.de)} le paga ${pesos(p.monto)} a ${nombre(p.a)}`) : ["Estamos a mano."])].join("\n");
    const enlace = () => `${location.origin}/herramientas/dividir-gastos#c=${aEnlace(c)}`;
    const compartir = async () => { try { await navigator.share({ title: "Cuentas claras", text: texto, url: enlace() }); } catch { /* cerró la hoja de compartir */ } };

    const entrada = (
        <>
            <LadoCabecera titulo="Quiénes son">
                <Accion onClick={() => { cambiar(VACIA); nuevo.current = "dg-n-p0"; }}>Empezar de cero</Accion>
                <Accion onClick={() => { setC(EJEMPLO); setTocada(false); setDeOtro(false); try { localStorage.removeItem(CLAVE); } catch { /* nada guardado */ } }}>Ver el ejemplo</Accion>
            </LadoCabecera>
            {deOtro ? <p className="cl-nota" role="status">Abriste la cuenta que te compartieron. Si cambias algo, reemplaza a la que tenías guardada en este equipo.</p> : null}
            <ul className="dg-gente">
                {c.personas.map((p, i) => (
                    <li key={p.id}>
                        <input id={`dg-n-${p.id}`} className="cl-entrada cl-chica" aria-label={`Nombre de la persona ${i + 1}`} placeholder={`Persona ${i + 1}`} maxLength={LIMITES.texto} autoComplete="off" value={p.nombre} onChange={(e) => editarPersona(p.id, { nombre: e.target.value })}
                            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing && i === c.personas.length - 1 && c.personas.length < LIMITES.personas) agregarPersona(); }} />
                        <select className="cl-entrada" aria-label={`Por cuántas personas cuenta ${nombre(p.id)}`} value={p.partes} onChange={(e) => editarPersona(p.id, { partes: Number(e.target.value) })}>
                            {Array.from({ length: LIMITES.partes }, (_, k) => <option key={k} value={k + 1}>{k ? `Cuenta por ${k + 1}` : "Una persona"}</option>)}
                        </select>
                        <button type="button" className="dg-quitar" aria-label={`Quitar a ${nombre(p.id)}`} disabled={c.personas.length <= 2} onClick={() => quitarPersona(p.id)}><Cruz /></button>
                    </li>
                ))}
            </ul>
            <div><Accion disabled={c.personas.length >= LIMITES.personas} onClick={agregarPersona}>Agregar persona</Accion></div>
            <div className="md-seccion">
                <h3>Qué se pagó</h3>
                <ul className="dg-gastos">
                    {c.gastos.map((g, i) => {
                        const todos = g.entre.length === c.personas.length, de = g.que.trim() || `el gasto ${i + 1}`;
                        return (
                            <li key={g.id}>
                                <input id={`dg-q-${g.id}`} className="cl-entrada cl-chica" aria-label={`Qué fue el gasto ${i + 1}`} placeholder="Qué fue" maxLength={LIMITES.texto} autoComplete="off" value={g.que} onChange={(e) => editarGasto(g.id, { que: e.target.value })} />
                                <div className="cl-prefijo"><span aria-hidden="true">$</span><CampoNumero className="cl-entrada" aria-label={`Cuánto costó ${de}`} valor={g.monto || null} alCambiar={(n) => editarGasto(g.id, { monto: Math.min(n ?? 0, LIMITES.monto) })} placeholder="0" /></div>
                                <select className="cl-entrada" aria-label={`Quién pagó ${de}`} value={g.pago} onChange={(e) => editarGasto(g.id, { pago: e.target.value })}>{c.personas.map((p) => <option key={p.id} value={p.id}>Pagó {nombre(p.id)}</option>)}</select>
                                <button type="button" className="dg-quitar" aria-label={`Quitar ${de}`} disabled={c.gastos.length <= 1} onClick={() => cambiar({ ...c, gastos: c.gastos.filter((x) => x.id !== g.id) })}><Cruz /></button>
                                <details>
                                    <summary>{todos ? "Se divide entre todos" : g.entre.length ? `Se divide entre ${lista(g.entre.map(nombre))}` : "Elige entre quiénes se divide"}</summary>
                                    <div className="dg-entre" role="group" aria-label={`Entre quiénes se divide ${de}`}>
                                        {c.personas.map((p) => <label key={p.id}><input type="checkbox" checked={g.entre.includes(p.id)} onChange={(e) => editarGasto(g.id, { entre: e.target.checked ? c.personas.filter((x) => x.id === p.id || g.entre.includes(x.id)).map((x) => x.id) : g.entre.filter((x) => x !== p.id) })} />{nombre(p.id)}</label>)}
                                        <button type="button" className="md-accion" disabled={!g.monto} onClick={() => editarGasto(g.id, { monto: Math.min(Math.round(g.monto * 1.1), LIMITES.monto) })}>Sumar 10&nbsp;% de propina</button>
                                    </div>
                                </details>
                            </li>
                        );
                    })}
                </ul>
                <div><Accion principal disabled={c.gastos.length >= LIMITES.gastos} onClick={agregarGasto}>Agregar gasto</Accion></div>
            </div>
        </>
    );

    const resultado = (
        <>
            <LadoCabecera titulo="Cómo quedan a mano"><Accion onClick={() => void copiar(texto, "texto")}>{copiado === "texto" ? "Copiado" : "Copiar para el grupo"}</Accion></LadoCabecera>
            {pagos.length ? (
                <ul className="dg-pagos">
                    {pagos.map((p) => <li key={`${p.de}-${p.a}`}><span><b>{nombre(p.de)}</b> le paga a <b>{nombre(p.a)}</b></span><strong>{pesos(p.monto)}</strong></li>)}
                </ul>
            ) : <p className="dg-amano">{total ? "Están a mano: nadie le debe a nadie." : "Escribe cuánto costó cada cosa."}</p>}
            <p className="cl-estado cl-mal" role="status">{sinNadie.length ? `Falta decir entre quiénes se divide ${sinNadie.map((g) => g.que.trim() || "un gasto").join(", ")}: por ahora no se cuenta.` : ""}</p>
            <p className="sr-solo" aria-live="polite">{total ? texto : ""}</p>
            <div className="md-seccion">
                <h3>Cuánto puso y cuánto le tocaba a cada uno</h3>
                <ul className="dg-saldos">
                    {saldos.map((b) => (
                        <li key={b.id} data-signo={Math.sign(b.saldo)}>
                            <span className="dg-nombre">{nombre(b.id)}<small>puso {pesos(b.pago)}, le tocaban {pesos(b.consumo)}</small></span>
                            <span className="dg-saldo">{b.saldo > 0 ? `Le deben ${pesos(b.saldo)}` : b.saldo < 0 ? `Debe ${pesos(-b.saldo)}` : "A mano"}</span>
                            <i aria-hidden="true" style={{ inlineSize: `${(Math.abs(b.saldo) / mayor) * 50}%` }} />
                        </li>
                    ))}
                </ul>
            </div>
            <div className="md-seccion">
                <h3>Que el grupo lo revise</h3>
                <p className="cl-nota">El enlace lleva la cuenta escrita adentro, después del «#»: no se guarda en ningún servidor. Quien lo abre puede corregir su copia y devolvértela.</p>
                <div className="md-fila-acciones">
                    {puedeCompartir ? <Accion principal onClick={() => void compartir()}>Compartir</Accion> : null}
                    <Accion onClick={() => void copiar(enlace(), "enlace")}>{copiado === "enlace" ? "Enlace copiado" : "Copiar enlace"}</Accion>
                </div>
            </div>
            <p className="cl-estado cl-mal" role="status">{fallo ? "No se pudo copiar: el navegador no dio permiso." : ""}</p>
            <Estado partes={[dondeSeProcesa(SLUG), `Total: ${pesos(total)}`, `${pagos.length} ${pagos.length === 1 ? "transferencia" : "transferencias"}, las menos posibles`]} />
        </>
    );
    return <div ref={raiz}><MesaDos etiqueta="Dividir gastos" entrada={entrada} resultado={resultado} /></div>;
}

const Cruz = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>;
