"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCopiar } from "@/lib/tools/copiar";
import { ARREPENTIRSE_DIAS, CONDICIONES, correoBueno, limpiarClave, pesos } from "@/lib/plan/reglas";
import type { VistaCuenta } from "@/lib/plan/suscripciones.server";
import { pedir } from "./pedir";

const dia = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" }), fecha = (s: string) => dia.format(new Date(s));
const PAGO: Record<string, string> = { aprobado: "Pagado", devuelto: "Devuelto", otro: "No se cobró" };
type Mal = { texto: string; campo?: string } | null;

/** El usuario que ve el gestor de contraseñas: la cuenta no tiene nombre, pero sin uno la clave no se guarda bien. */
const Usuario = () => <input className="sr-only" type="text" name="username" autoComplete="username" defaultValue="Plan de devnico.cl" readOnly tabIndex={-1} aria-hidden="true" />;

export function Cuenta({ vista, oferta, lecturas, vuelta }: { vista: VistaCuenta | null; oferta: { precio: number } | null; lecturas: number; vuelta: boolean }) {
    const [clave, setClave] = useState<string | null>(null);
    if (clave) return <ClaveNueva clave={clave} />;
    return vista ? <Dentro vista={vista} oferta={oferta} lecturas={lecturas} vuelta={vuelta} /> : <Fuera oferta={oferta} alCrear={setClave} />;
}

function Fuera({ oferta, alCrear }: { oferta: { precio: number } | null; alCrear: (c: string) => void }) {
    const [ocupado, setOcupado] = useState<"crear" | "entrar" | null>(null), [mal, setMal] = useState<Mal>(null), campo = useRef<HTMLInputElement>(null), [ver, setVer] = useState(false);
    const crear = async () => { setOcupado("crear"); setMal(null); const r = await pedir<{ clave: string }>("/api/plan/cuenta"); setOcupado(null); if (r.ok) alCrear(r.d.clave); else setMal({ texto: r.error, campo: "crear" }); };
    const entrar = async (e: FormEvent) => {
        e.preventDefault(); const c = campo.current!.value, no = (texto: string) => { setMal({ texto, campo: "clave" }); campo.current?.focus(); };
        if (!limpiarClave(c)) { no("La clave tiene 20 letras y números, como abcde-23456-fghjk-789mn."); return; }
        setOcupado("entrar"); setMal(null); const r = await pedir("/api/plan/entrar", { clave: c });
        if (r.ok) window.location.assign("/plan/cuenta"); else { setOcupado(null); no(r.error); }
    };
    return (
        <>
            <header className="pl-cabeza"><h1>Tu cuenta</h1></header>
            {oferta ? (
                <div className="pl-parte">
                    <h2>Es primera vez</h2>
                    <p>Tu cuenta es una clave que se crea ahora. No pido nombre ni correo.</p>
                    <button type="button" className="pl-boton" data-principal disabled={!!ocupado} onClick={() => void crear()}>{ocupado === "crear" ? "Creando…" : "Crear mi cuenta"}</button>
                    <p className="pl-mal" role="alert">{mal?.campo === "crear" ? mal.texto : ""}</p>
                </div>
            ) : null}
            <div className="pl-parte" id="entrar">
                <h2>Ya tengo mi clave</h2>
                <form className="pl-forma" method="post" noValidate onSubmit={(e) => void entrar(e)}>
                    <Usuario />
                    <label htmlFor="plan-clave">Clave de tu cuenta</label>
                    <div className="pl-junto">
                        <input ref={campo} id="plan-clave" name="password" type={ver ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" spellCheck={false} required maxLength={60} enterKeyHint="go" aria-invalid={mal?.campo === "clave" || undefined} aria-describedby={mal?.campo === "clave" ? "plan-clave-mal" : undefined} onInput={() => setMal(null)} />
                        <button type="button" className="pl-boton" aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? "Ocultar" : "Mostrar"}</button>
                    </div>
                    {mal?.campo === "clave" ? <p className="pl-mal" id="plan-clave-mal">{mal.texto}</p> : null}
                    <button className="pl-boton" data-principal={!oferta || undefined} disabled={!!ocupado}>{ocupado === "entrar" ? "Entrando…" : "Entrar"}</button>
                </form>
                <p className="pl-nota">¿La perdiste? Escribe a <a href="mailto:contacto@devnico.cl">contacto@devnico.cl</a> con el número de operación de tu pago, y te doy otra.</p>
            </div>
        </>
    );
}

function ClaveNueva({ clave }: { clave: string }) {
    const { copiado, fallo, copiar } = useCopiar(2500), titulo = useRef<HTMLHeadingElement>(null);
    useEffect(() => { titulo.current?.focus(); }, []);
    return (
        <>
            <header className="pl-cabeza"><h1 ref={titulo} tabIndex={-1}>Guarda tu clave</h1><p>Es la única forma de entrar a tu cuenta, y no se vuelve a mostrar.</p></header>
            <output className="pl-clave" translate="no">{clave}</output>
            <form className="pl-forma" action="/plan/cuenta" method="post" onSubmit={(e) => { e.preventDefault(); window.location.assign("/plan/cuenta"); }}>
                <Usuario />
                <input className="sr-only" type="password" name="password" autoComplete="new-password" value={clave} readOnly tabIndex={-1} aria-hidden="true" />
                <div className="pl-botones">
                    <button type="button" className="pl-boton" onClick={() => void copiar(clave, "clave")}>{copiado ? "Copiada" : "Copiar la clave"}</button>
                    <button className="pl-boton" data-principal>Ya la guardé, seguir</button>
                </div>
                <p className="pl-nota" role="status">{fallo ? "No se pudo copiar. Selecciónala y cópiala a mano." : "Al seguir, tu navegador puede ofrecer guardarla."}</p>
            </form>
        </>
    );
}

function Dentro({ vista: v, oferta, lecturas, vuelta }: { vista: VistaCuenta; oferta: { precio: number } | null; lecturas: number; vuelta: boolean }) {
    const router = useRouter(), [mal, setMal] = useState<Mal>(null), [ocupado, setOcupado] = useState(false), [dicho, setDicho] = useState(""), [intentos, setIntentos] = useState(0), esperando = vuelta && v.esperandoPago;
    // Mercado Pago confirma a los segundos de volver: se pregunta solo durante un minuto y después queda el botón.
    useEffect(() => { if (!esperando || intentos >= 10) return; const t = setTimeout(() => { setIntentos((n) => n + 1); router.refresh(); }, 6000); return () => clearTimeout(t); }, [esperando, intentos, router]);
    const cortar = async (devolver: boolean) => {
        setOcupado(true); setMal(null); const r = await pedir("/api/plan/cancelar", { devolver }); setOcupado(false);
        if (r.ok) setDicho(devolver ? "Listo: se canceló y se devolvió el pago. El plazo en que aparece depende de tu banco." : "Listo: no se te vuelve a cobrar."); else setMal({ texto: r.error, campo: "cortar" });
        router.refresh();
    };
    const salir = async () => { setOcupado(true); await pedir("/api/plan/salir"); window.location.assign("/plan/cuenta"); };
    const quedan = Math.max(0, lecturas - v.usadas), monto = v.monto ?? 0;
    return (
        <>
            <header className="pl-cabeza">
                <h1>Tu cuenta</h1>
                {v.vigente && v.hasta ? (
                    <>
                        <p>{v.estado === "cancelada" ? `Cancelaste. Puedes usarla hasta el ${fecha(v.hasta)}.` : v.proximoCobro ? `Pagada. El próximo cobro es el ${fecha(v.proximoCobro)}, por ${pesos(monto)}.` : `Pagada hasta el ${fecha(v.hasta)}.`}</p>
                        <p>{quedan ? `Te ${quedan === 1 ? "queda 1 lectura" : `quedan ${quedan} de ${lecturas} lecturas`} este mes.` : "Ya usaste las lecturas de este mes."} El día 1 parten de nuevo.</p>
                        <div className="pl-botones"><Link className="pl-boton" data-principal href="/plan/leer">Leer mi CV</Link></div>
                    </>
                ) : null}
            </header>
            <p className="pl-dicho" role="status">{dicho}</p>

            {esperando ? (
                <div className="pl-parte" aria-live="polite">
                    <h2>{intentos < 10 ? "Esperando la confirmación del pago" : "El pago todavía no aparece"}</h2>
                    <p>{intentos < 10 ? "Mercado Pago suele confirmar en menos de un minuto. No hace falta que hagas nada." : "Si ya pagaste, no pagues de nuevo: revisa en unos minutos. Si no terminaste, puedes volver a intentarlo aquí abajo."}</p>
                    {intentos >= 10 ? <button type="button" className="pl-boton" onClick={() => setIntentos(0)}>Revisar de nuevo</button> : null}
                </div>
            ) : null}
            {!v.vigente && (!esperando || intentos >= 10) && !v.puedeCancelar ? oferta ? <Suscribirse precio={oferta.precio} lecturas={lecturas} antes={v.pagos.length > 0} /> : <p>Por ahora no se aceptan suscripciones nuevas.</p> : null}
            {!v.vigente && v.puedeCancelar ? <p>El último cobro no pasó. Mercado Pago lo reintenta solo; revisa el medio de pago en tu cuenta de Mercado Pago, en Suscripciones.</p> : null}

            {v.pagos.length ? (
                <div className="pl-parte">
                    <h2>Tus pagos</h2>
                    <table className="pl-pagos"><thead><tr><th scope="col">Fecha</th><th scope="col">Operación</th><th scope="col">Monto</th><th scope="col">Estado</th></tr></thead>
                        <tbody>{v.pagos.map((p) => <tr key={p.id}><td>{fecha(p.fecha)}</td><td>{p.id}</td><td>{pesos(p.monto)}</td><td>{PAGO[p.estado] ?? p.estado}</td></tr>)}</tbody></table>
                </div>
            ) : null}

            {v.puedeCancelar || v.puedeDevolver ? (
                <div className="pl-parte">
                    <h2>Dejar el plan</h2>
                    {v.puedeCancelar ? <Preguntar boton="Cancelar la suscripción" ocupado={ocupado} titulo="¿Cancelar la suscripción?" accion="Sí, cancelar" alAceptar={() => void cortar(false)}>No se te vuelve a cobrar{v.hasta ? `, y puedes seguir usándola hasta el ${fecha(v.hasta)}` : ""}.</Preguntar> : null}
                    {v.puedeDevolver ? <Preguntar boton="Cancelar y devolver el pago" ocupado={ocupado} titulo="¿Devolver el pago?" accion={`Sí, devolver ${pesos(monto)}`} alAceptar={() => void cortar(true)}>La suscripción termina ahora y vuelve el pago completo al mismo medio. Se puede hasta {ARREPENTIRSE_DIAS} días después de pagar.</Preguntar> : null}
                    <p className="pl-mal" role="alert">{mal?.campo === "cortar" ? mal.texto : ""}</p>
                </div>
            ) : null}

            <div className="pl-parte pl-botones"><button type="button" className="pl-boton" disabled={ocupado} onClick={() => void salir()}>Salir de la cuenta</button><Link href="/plan/condiciones">Condiciones</Link></div>
        </>
    );
}

function Suscribirse({ precio, lecturas, antes }: { precio: number; lecturas: number; antes: boolean }) {
    const [mal, setMal] = useState<Mal>(null), [yendo, setYendo] = useState(false), correo = useRef<HTMLInputElement>(null), acepto = useRef<HTMLInputElement>(null);
    // Al volver con «Atrás» desde Mercado Pago, el navegador muestra la página tal como quedó: el botón tiene que servir otra vez.
    useEffect(() => { const f = (e: PageTransitionEvent) => { if (e.persisted) setYendo(false); }; window.addEventListener("pageshow", f); return () => window.removeEventListener("pageshow", f); }, []);
    const fallar = (texto: string, campo?: string) => { setMal({ texto, campo }); (campo === "acepto" ? acepto : correo).current?.focus(); };
    const pagar = async (e: FormEvent) => {
        e.preventDefault(); const c = correo.current!.value.trim();
        if (!correoBueno(c)) { fallar("Escribe el correo de tu cuenta de Mercado Pago, como nombre@correo.cl.", "correo"); return; }
        if (!acepto.current!.checked) { fallar("Marca que leíste las condiciones para seguir.", "acepto"); return; }
        setMal(null); setYendo(true); const r = await pedir<{ url: string }>("/api/plan/suscripcion", { correo: c, condiciones: CONDICIONES, precio });
        if (r.ok) window.location.assign(r.d.url); else { setYendo(false); fallar(r.error, r.campo ?? "general"); }
    };
    const de = (c: string) => (mal?.campo === c ? { "aria-invalid": true, "aria-describedby": `plan-${c}-mal` } as const : {}), error = (c: string): ReactNode => (mal?.campo === c ? <p className="pl-mal" id={`plan-${c}-mal`}>{mal.texto}</p> : null);
    return (
        <div className="pl-parte">
            <h2>{antes ? "Suscribirme de nuevo" : "Suscribirme"}</h2>
            <p><strong>{pesos(precio)} al mes</strong>, IVA incluido, por {lecturas} lecturas cada mes. Se cobra solo hasta que canceles.</p>
            <form className="pl-forma" method="post" noValidate onSubmit={(e) => void pagar(e)}>
                <label htmlFor="plan-correo">Correo de tu cuenta de Mercado Pago</label>
                <input ref={correo} id="plan-correo" name="email" type="email" autoComplete="email" required maxLength={120} enterKeyHint="go" {...de("correo")} onInput={() => setMal(null)} />
                <p className="pl-nota">Tiene que ser el mismo con que vas a pagar. Se lo paso a Mercado Pago y no lo guardo.</p>
                {error("correo")}
                <label className="pl-acepto"><input ref={acepto} type="checkbox" name="acepto" required {...de("acepto")} onChange={() => setMal(null)} /><span>Leí y acepto las <Link href="/plan/condiciones" target="_blank">condiciones</Link></span></label>
                {error("acepto")}
                <button className="pl-boton" data-principal disabled={yendo}>{yendo ? "Abriendo Mercado Pago…" : "Ir a pagar en Mercado Pago"}</button>
                <div role="alert">{error("general")}</div>
            </form>
        </div>
    );
}

function Preguntar({ boton, titulo, accion, ocupado, alAceptar, children }: { boton: string; titulo: string; accion: string; ocupado: boolean; alAceptar: () => void; children: ReactNode }) {
    const d = useRef<HTMLDialogElement>(null);
    return (
        <>
            <button type="button" className="pl-boton" disabled={ocupado} onClick={() => { d.current!.returnValue = ""; d.current!.showModal(); }}>{boton}</button>
            <dialog ref={d} className="pl-dialogo" aria-label={titulo} onClose={() => { if (d.current!.returnValue === "si") alAceptar(); }}>
                <form method="dialog">
                    <h3>{titulo}</h3><p>{children}</p>
                    <div className="pl-botones"><button className="pl-boton" value="">Volver</button><button className="pl-boton" data-principal value="si">{accion}</button></div>
                </form>
            </dialog>
        </>
    );
}
