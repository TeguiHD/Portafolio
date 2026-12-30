"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { enChile } from "@/modules/temporadas/calendario";
import { aplica, articulo, ARTICULOS, diceEstado, inicio, MAXIMO, pendientes, pesos, PUESTOS, TOPE_MES, total, type Accion, type Pedido, type Puesto } from "./motor";
import "./compras.css";

const ORDEN: readonly Puesto[] = ["taller", "jefatura", "bodega"];
const hora = () => { const { h, min } = enChile(Date.now()); return `${h}:${String(min).padStart(2, "0")}`; };

/** Un sistema de compras chico que se usa de verdad: lo que hace un puesto les llega a los otros y queda en el registro. */
export function Compras() {
    const [s, setS] = useState(inicio), [puesto, setPuesto] = useState<Puesto>("taller"), [aviso, setAviso] = useState<{ dice: string; sigue?: Puesto }>({ dice: "" });
    const [mal, setMal] = useState<{ donde: string; no: string } | null>(null), [rechaza, setRechaza] = useState<number | null>(null), raiz = useRef<HTMLDivElement>(null);
    const ve = (p: Puesto, foco = false) => { setPuesto(p); setMal(null); setRechaza(null); if (foco) raiz.current?.querySelector<HTMLElement>(`#sc-${p}`)?.focus({ preventScroll: true }); };
    /** Devuelve si se hizo. Un error queda junto a lo que lo causó (`donde`) y el foco vuelve ahí. */
    const haz = (a: Accion, donde: string): boolean => {
        const r = aplica(s, puesto, a, hora());
        if (!r.ok) { setMal({ donde, no: r.no }); setAviso({ dice: "" }); return false; }
        setS(r.sistema); setMal(null); setRechaza(null); setAviso({ dice: r.dice, sigue: r.sigue }); return true;
    };
    const flechas = (e: KeyboardEvent) => {
        const i = ORDEN.indexOf(puesto), va = e.key === "ArrowRight" ? (i + 1) % 3 : e.key === "ArrowLeft" ? (i + 2) % 3 : e.key === "Home" ? 0 : e.key === "End" ? 2 : -1;
        if (va >= 0) { e.preventDefault(); ve(ORDEN[va]!, true); }
    };
    const pide = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); const f = e.currentTarget, d = new FormData(f), para = String(d.get("para") ?? ""), cuantos = Number(d.get("cuantos")), donde = Number.isInteger(cuantos) && cuantos > 0 && cuantos <= MAXIMO ? "para" : "cuantos";
        if (haz({ que: "pedir", articulo: String(d.get("articulo")), cuantos, para }, donde)) f.reset(); else (f.elements.namedItem(donde) as HTMLElement).focus();
    };
    const error = (donde: string) => mal?.donde === donde ? <p className="sc-mal" id={`sc-mal-${donde}`} role="alert">{mal.no}</p> : null;
    const con = (donde: string) => mal?.donde === donde ? { "aria-invalid": true, "aria-describedby": `sc-mal-${donde}` } : {};
    const baja = async (p: Pedido) => {
        const { ordenEnPdf } = await import("./orden"), url = URL.createObjectURL(await ordenEnPdf(p, new Date().toLocaleDateString("es-CL", { timeZone: "America/Santiago", dateStyle: "long" })));
        Object.assign(document.createElement("a"), { href: url, download: `orden-de-compra-${p.folio}.pdf` }).click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };
    const fila = (p: Pedido, extra?: ReactNode) => <li key={p.folio}><p><b>{p.cuantos} × {articulo(p.articulo)!.nombre}</b><span>{p.para}</span></p>{extra}</li>;

    const paneles: Record<Puesto, ReactNode> = {
        taller: <>
            <form className="sc-pide" onSubmit={pide} noValidate>
                <label>Qué necesitas<select name="articulo">{ARTICULOS.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
                <label>Cuántos<input name="cuantos" type="number" inputMode="numeric" min={1} max={MAXIMO} defaultValue={1} {...con("cuantos")} /></label>
                <label className="sc-largo">Para qué<input name="para" type="text" maxLength={80} autoComplete="off" {...con("para")} /></label>
                {error("cuantos")}{error("para")}
                <button className="boton lleno">Pedir</button>
            </form>
            <h3>Mis pedidos</h3>
            <ul className="sc-filas">{s.pedidos.map((p) => fila(p, <span className="sc-estado" data-que={p.estado}>{diceEstado(p)}</span>))}</ul>
        </>,
        jefatura: <>
            <div className="sc-tope"><p id="sc-tope"><b>{pesos(TOPE_MES - s.gastado)}</b> quedan de {pesos(TOPE_MES)} este mes</p><progress max={TOPE_MES} value={s.gastado} aria-labelledby="sc-tope" /></div>
            <h3>Por aprobar</h3>
            {pendientes(s, "jefatura") ? <ul className="sc-filas">{s.pedidos.filter((p) => p.estado === "espera").map((p) => fila(p, <>
                <span className="sc-monto">{pesos(total(p))}<small>hay {s.stock[p.articulo]} en bodega</small></span>
                {rechaza === p.folio
                    ? <form className="sc-motivo" noValidate onSubmit={(e) => { e.preventDefault(); const m = e.currentTarget.elements.namedItem("motivo") as HTMLInputElement; if (!haz({ que: "rechazar", folio: p.folio, motivo: m.value }, `r${p.folio}`)) m.focus(); }}>
                        <label>Motivo del rechazo<input name="motivo" type="text" maxLength={80} autoComplete="off" autoFocus {...con(`r${p.folio}`)} /></label>{error(`r${p.folio}`)}
                        <div className="sc-botones"><button className="boton lleno">Rechazar</button><button type="button" className="boton linea" onClick={() => { setRechaza(null); setMal(null); }}>Volver</button></div>
                    </form>
                    : <div className="sc-botones"><button type="button" className="boton lleno" {...con(`a${p.folio}`)} onClick={() => haz({ que: "aprobar", folio: p.folio }, `a${p.folio}`)}>Aprobar<span className="sc-voz"> el pedido {p.folio}</span></button><button type="button" className="boton linea" onClick={() => { setRechaza(p.folio); setMal(null); }}>Rechazar<span className="sc-voz"> el pedido {p.folio}</span></button>{error(`a${p.folio}`)}</div>}
            </>))}</ul> : <p className="sc-nada">Nada por aprobar.</p>}
        </>,
        bodega: <>
            <h3>Por llegar</h3>
            {pendientes(s, "bodega") ? <ul className="sc-filas">{s.pedidos.filter((p) => p.estado === "aprobado" || p.estado === "parcial").map((p) => fila(p, <>
                <button type="button" className="sc-orden" onClick={() => void baja(p)}>Orden de compra {p.folio} (PDF)</button>
                <form className="sc-llega" noValidate onSubmit={(e) => { e.preventDefault(); const c = e.currentTarget.elements.namedItem("llegaron") as HTMLInputElement; if (!haz({ que: "recibir", folio: p.folio, cuantos: Number(c.value) }, `l${p.folio}`)) c.focus(); }}>
                    <label>Llegaron<input key={p.recibidos} name="llegaron" type="number" inputMode="numeric" min={1} max={p.cuantos - p.recibidos} defaultValue={p.cuantos - p.recibidos} {...con(`l${p.folio}`)} /></label><span className="sc-de">de {p.cuantos - p.recibidos}</span><button className="boton lleno">Recibir</button>{error(`l${p.folio}`)}
                </form>
            </>))}</ul> : <p className="sc-nada">Nada por llegar.</p>}
            <h3>En bodega</h3>
            <ul className="sc-stock">{ARTICULOS.map((a) => { const n = s.stock[a.id]!; return <li key={a.id}><span>{a.nombre}</span><span>{n < a.minimo ? <small>bajo el mínimo de {a.minimo}</small> : null}<b>{n}</b></span></li>; })}</ul>
        </>,
    };

    return (
        <div className="sc" ref={raiz}>
            <div className="sc-puestos" role="tablist" aria-label="Entrar como" onKeyDown={flechas}>
                {ORDEN.map((p) => { const n = pendientes(s, p); return <button key={p} type="button" role="tab" id={`sc-${p}`} aria-selected={p === puesto} tabIndex={p === puesto ? 0 : -1} onClick={() => ve(p)}><b>{PUESTOS[p].nombre}{n ? <i key={n}><span className="sc-voz">, por hacer: </span>{n}</i> : null}</b><small>{PUESTOS[p].persona}</small></button>; })}
            </div>
            <div className="sc-cuerpo">
                <div>
                    {ORDEN.map((p) => <div key={p} role="tabpanel" aria-labelledby={`sc-${p}`} hidden={p !== puesto}>{paneles[p]}</div>)}
                    <div className="sc-aviso"><p role="status">{aviso.dice}</p>{aviso.sigue && aviso.sigue !== puesto ? <button type="button" onClick={() => ve(aviso.sigue!, true)}>Seguir como {PUESTOS[aviso.sigue].nombre}</button> : null}</div>
                </div>
                <div className="sc-registro">
                    <h3>Registro</h3>
                    <ol>{s.pasos.slice(0, 8).map((p) => <li key={p.n}><time>{p.hora}</time><span><b>{PUESTOS[p.quien].persona}</b> {p.que}</span></li>)}</ol>
                    <button type="button" onClick={() => { setS(inicio()); setAviso({ dice: "Empezaste de nuevo." }); ve("taller"); }}>Empezar de nuevo</button>
                </div>
            </div>
        </div>
    );
}
