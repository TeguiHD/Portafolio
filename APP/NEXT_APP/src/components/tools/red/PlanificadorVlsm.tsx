"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { Accion, Campo, LadoCabecera } from "@/components/tools/mesa/MesaDos";
import { CampoNumero } from "@/components/ui/CampoNumero";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { descargarTexto } from "@/lib/tools/descargar";
import { MAX_SUBREDES_VLSM, planComoCsv, planComoTexto, planificarVlsm, type PedidoVlsm } from "@/lib/tools/vlsm";

interface Fila { id: number; nombre: string; hosts: number | null }
const EJEMPLO: Fila[] = [{ id: 1, nombre: "Usuarios", hosts: 100 }, { id: 2, nombre: "Invitados", hosts: 50 }, { id: 3, nombre: "Servidores", hosts: 20 }, { id: 4, nombre: "Enlace WAN", hosts: 2 }];
const cl = new Intl.NumberFormat("es-CL");

/** Reparte una red según cuántos equipos necesita cada parte (VLSM). Entrega los dos lados de la mesa. */
export function usePlanificadorVlsm(slug: string): { entrada: ReactNode; resultado: ReactNode } {
    const [base, setBase] = useState("192.168.10.0/24"), [filas, setFilas] = useState(EJEMPLO), siguiente = useRef(EJEMPLO.length + 1);
    const { copiado, fallo, copiar } = useCopiarHerramienta(slug);
    const conHosts = useMemo<PedidoVlsm[]>(() => filas.flatMap((f, i) => (f.hosts === null ? [] : [{ nombre: f.nombre.trim() || `Subred ${i + 1}`, hosts: f.hosts }])), [filas]);
    const sinHosts = filas.filter((f) => f.hosts === null && f.nombre.trim()).map((f) => f.nombre.trim());
    const plan = useMemo(() => planificarVlsm(base, conHosts), [base, conHosts]);

    const cambiar = (id: number, c: Partial<Fila>) => setFilas((a) => a.map((f) => (f.id === id ? { ...f, ...c } : f)));
    // Los clics se aplican antes del siguiente cuadro, así que el campo nuevo ya existe al enfocarlo.
    const enfocar = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
    const agregar = () => { const id = siguiente.current++; setFilas((a) => [...a, { id, nombre: "", hosts: null }]); enfocar(`vlsm-nombre-${id}`); };
    const quitar = (id: number) => {
        const i = filas.findIndex((f) => f.id === id), vecina = filas[i + 1] ?? filas[i - 1];
        setFilas((a) => a.filter((f) => f.id !== id)); enfocar(vecina ? `vlsm-nombre-${vecina.id}` : "vlsm-agregar");
    };

    const entrada = (
        <>
            <Campo htmlFor="vlsm-base" etiqueta="Red base (CIDR)"><input id="vlsm-base" className="cl-entrada" value={base} autoComplete="off" spellCheck={false} maxLength={22} aria-invalid={!plan.ok || undefined} aria-describedby="vlsm-error" onChange={(e) => setBase(e.target.value)} /></Campo>
            <fieldset className="sb-pedidos">
                <legend className="md-etiqueta">Cuántos equipos necesita cada una</legend>
                <ul>
                    {filas.map((f, i) => (
                        <li key={f.id}>
                            <input id={`vlsm-nombre-${f.id}`} className="cl-entrada" aria-label={`Nombre de la subred ${i + 1}`} placeholder={`Subred ${i + 1}`} maxLength={40} autoComplete="off" value={f.nombre} onChange={(e) => cambiar(f.id, { nombre: e.target.value })} />
                            <CampoNumero className="cl-entrada" aria-label={`Hosts necesarios en ${f.nombre.trim() || `subred ${i + 1}`}`} placeholder="0" valor={f.hosts} alCambiar={(hosts) => cambiar(f.id, { hosts })} />
                            <button type="button" className="md-accion" disabled={filas.length === 1} aria-label={`Quitar ${f.nombre.trim() || `subred ${i + 1}`}`} onClick={() => quitar(f.id)}>×</button>
                        </li>
                    ))}
                </ul>
            </fieldset>
            <div className="md-fila-acciones"><Accion id="vlsm-agregar" disabled={filas.length >= MAX_SUBREDES_VLSM} onClick={agregar}>Agregar subred</Accion></div>
            <p className="cl-nota">Se asignan de la más grande a la más chica, cada una alineada a su tamaño. Cada subred reserva la dirección de red y la de broadcast: un enlace de 2 equipos queda en /30.</p>
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="Planificar subredes (VLSM)">
                {plan.ok ? <><Accion onClick={() => void copiar(planComoTexto(plan), "vlsm")}>{copiado === "vlsm" ? "Copiada" : fallo === "vlsm" ? "No se pudo copiar" : "Copiar tabla"}</Accion><Accion onClick={() => descargarTexto(planComoCsv(plan), `vlsm-${plan.base.red}-${plan.base.prefijo}.csv`, "text/csv")}>Descargar CSV</Accion></> : null}
            </LadoCabecera>
            <p id="vlsm-error" className="cl-estado cl-mal" role="status">{plan.ok ? "" : plan.error}</p>
            {plan.ok ? (
                <>
                    {plan.base.ajustada ? <p className="cl-nota">Se usa la red {plan.base.red}/{plan.base.prefijo}, que contiene la dirección que escribiste.</p> : null}
                    <div className="sb-mapa" role="img" aria-label={`Ocupado ${cl.format(plan.usadas)} de ${cl.format(plan.base.tamano)} direcciones`}>
                        {plan.subredes.map((s, i) => <span key={i} data-parte={i % 5} style={{ flexGrow: s.tamano }} title={`${s.nombre}: ${s.red}/${s.prefijo}`} />)}
                        {plan.libresTotal ? <span style={{ flexGrow: plan.libresTotal }} title="Libre" /> : null}
                    </div>
                    <dl className="cl-filas">
                        <div className="cl-fila"><dt>Direcciones asignadas</dt><dd>{cl.format(plan.usadas)} de {cl.format(plan.base.tamano)}</dd></div>
                        <div className="cl-fila"><dt>Direcciones libres</dt><dd>{cl.format(plan.libresTotal)}</dd></div>
                    </dl>
                    <div className="sb-tabla" role="region" aria-label={`Plan de ${plan.base.red}/${plan.base.prefijo}`} tabIndex={0}>
                        <table>
                            <thead><tr>{["Subred", "Red", "Primera", "Última", "Broadcast", "Máscara", "Pide", "Caben"].map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
                            <tbody>{plan.subredes.map((s, i) => <tr key={i}><th scope="row">{s.nombre}</th><td>{s.red}/{s.prefijo}</td><td>{s.primerHost}</td><td>{s.ultimoHost}</td><td>{s.broadcast}</td><td>{s.mascara}</td><td>{cl.format(s.pedidos)}</td><td>{cl.format(s.hostsUtiles)}</td></tr>)}</tbody>
                        </table>
                    </div>
                    <p className="cl-nota">{plan.libres.length ? `Espacio libre: ${plan.libres.map((b) => `${b.red}/${b.prefijo}`).join(", ")}` : "La red base quedó completa."}</p>
                    {sinHosts.length ? <p className="cl-nota">Sin cantidad, fuera del plan: {sinHosts.join(", ")}.</p> : null}
                </>
            ) : null}
        </>
    );
    return { entrada, resultado };
}
