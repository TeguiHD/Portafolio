"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCopiar } from "@/lib/tools/copiar";
import { claveMercadoMal } from "@/lib/plan/reglas";
import { confirmar } from "@/modules/admin/confirmar/confirmar";
import { fetchConIdentidad } from "@/modules/admin/confirmar/identidad";
import { BOTON, BOTON_PELIGRO, BOTON_SEC, CAMPO, ENLACE, ETIQUETA, TITULO } from "@/app/admin/jobs/estilos";

type Cual = "mercadopago" | "mercadopago-avisos"; type Guardada = { termina: string; desde: string } | null;
const fecha = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Santiago" });

const hora = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/Santiago" });

export function ClavesDePago({ iniciales, aviso, ultimo }: { iniciales: Record<Cual, Guardada>; aviso: string; ultimo: { cuando: number; bien: boolean } | null }) {
    const { copiado, copiar } = useCopiar();
    return (
        <section aria-labelledby="claves-pago">
            <h2 id="claves-pago" className={`${TITULO} mb-2`}>Mercado Pago</h2>
            <details className="pp-como" open={!iniciales.mercadopago || !iniciales["mercadopago-avisos"]}><summary>Cómo conectarlo</summary><ol className="pp-pasos">
                <li>En <a className={ENLACE} href="https://www.mercadopago.cl/developers/panel/app" target="_blank" rel="noopener noreferrer">Tus integraciones</a>, crea una aplicación y elige <strong>Suscripciones</strong>.</li>
                <li>En Credenciales, copia el <strong>Access Token</strong> y pégalo aquí como clave de cobro.</li>
                <li>En Webhooks, pega <code>{aviso}</code> <button type="button" className={ENLACE} onClick={() => void copiar(aviso)}>{copiado ? "Copiada" : "Copiar"}</button>, marca <strong>Planes y suscripciones</strong> y <strong>Pagos</strong>, y guarda. La clave secreta que aparece es la de los avisos.</li>
                <li>Con las dos guardadas, usa <strong>Simular notificación</strong> ahí mismo y recarga esta página.</li>
            </ol></details>
            <ul className="ia-claves mt-4"><Clave cual="mercadopago" nombre="Clave de cobro" inicial={iniciales.mercadopago} /><Clave cual="mercadopago-avisos" nombre="Clave secreta de los avisos" inicial={iniciales["mercadopago-avisos"]} /></ul>
            {iniciales["mercadopago-avisos"] ? <p className="mt-3 max-w-[62ch] text-[15px]">{ultimo ? `El último aviso llegó el ${hora.format(ultimo.cuando)} y su firma ${ultimo.bien ? "está bien" : "no calza: revisa que la clave secreta sea la de esta aplicación"}.` : "Todavía no llega ningún aviso desde que se reinició el sitio."}</p> : null}
            <p className="mt-3 max-w-[62ch] text-sm text-[var(--mut)]">Se guardan cifradas y no se vuelven a mostrar.</p>
        </section>
    );
}

function Clave({ cual, nombre, inicial }: { cual: Cual; nombre: string; inicial: Guardada }) {
    const id = useId(), router = useRouter(), campo = useRef<HTMLInputElement>(null), [guardada, setGuardada] = useState(inicial), [abierta, setAbierta] = useState(false), [ocupado, setOcupado] = useState(false), [mal, setMal] = useState<string | null>(null), [prueba, setPrueba] = useState<{ bien: boolean; texto: string } | null>(null);
    const pedir = async (metodo: "PUT" | "DELETE" | "POST", cuerpo: object) => {
        const init = { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cual, ...cuerpo }) }, r = metodo === "POST" ? await fetch("/api/admin/plan/clave", init) : await fetchConIdentidad(metodo === "PUT" ? "guardar una clave" : "quitar una clave", "/api/admin/plan/clave", init);
        return { ok: r.ok, d: await r.json().catch(() => ({})) as { error?: string; bien?: boolean; clave?: Guardada } };
    };
    const ocupar = async (f: () => Promise<void>) => { setOcupado(true); try { await f(); } catch { toast.error("No hay conexión con el servidor."); } finally { setOcupado(false); } };
    const probar = () => ocupar(async () => { setPrueba(null); const { d } = await pedir("POST", {}); setPrueba(d.bien ? { bien: true, texto: "Funciona." } : { bien: false, texto: d.error ?? "No se pudo probar." }); });
    const guardar = async (e: React.FormEvent) => {
        e.preventDefault(); const clave = campo.current!.value.trim(), no = claveMercadoMal(cual, clave); setMal(no); if (no) { campo.current!.focus(); return; }
        let quedo = false;
        await ocupar(async () => { const { ok, d } = await pedir("PUT", { clave }); if (!ok) { setMal(d.error ?? "No se pudo guardar."); campo.current?.focus(); return; } setGuardada(d.clave ?? null); setAbierta(false); quedo = true; router.refresh(); });
        if (quedo && cual === "mercadopago") await probar();
    };
    const quitar = async () => {
        if (!(await confirmar({ titulo: `¿Quitar la ${nombre.toLowerCase()}?`, detalle: "Anúlala también en Mercado Pago si ya no la vas a usar.", accion: "Quitar", peligro: true }))) return;
        await ocupar(async () => { const { ok, d } = await pedir("DELETE", {}); if (!ok) { toast.error(d.error ?? "No se pudo quitar."); return; } setGuardada(null); setPrueba(null); router.refresh(); });
    };
    return (
        <li aria-busy={ocupado}>
            <div className="ia-clave-datos"><h3>{nombre}</h3><p>{guardada ? `Termina en ${guardada.termina}, guardada el ${fecha.format(new Date(guardada.desde))}.` : "Sin clave."}</p><p role="status" data-bien={prueba?.bien}>{prueba?.texto}</p></div>
            {!guardada || abierta ? (
                <form noValidate onSubmit={(e) => void guardar(e)}>
                    <label htmlFor={id} className={ETIQUETA}>{nombre}</label>
                    <div className="ia-clave-campo">
                        <input ref={campo} id={id} name="clave" type="password" required maxLength={400} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} data-1p-ignore data-lpignore="true" className={CAMPO} aria-invalid={!!mal} aria-describedby={mal ? `${id}-e` : undefined} onInput={() => setMal(null)} />
                        <button className={BOTON} disabled={ocupado}>Guardar</button>
                        {abierta && <button type="button" className={BOTON_SEC} onClick={() => { setAbierta(false); setMal(null); }}>Cancelar</button>}
                    </div>
                    {mal && <p id={`${id}-e`} className="ia-mal">{mal}</p>}
                </form>
            ) : (
                <div className="ia-clave-botones">
                    {cual === "mercadopago" ? <button type="button" className={BOTON_SEC} disabled={ocupado} onClick={() => void probar()}>Probar</button> : null}
                    <button type="button" className={BOTON_SEC} disabled={ocupado} onClick={() => { setPrueba(null); setAbierta(true); }}>Cambiar</button>
                    <button type="button" className={BOTON_PELIGRO} disabled={ocupado} onClick={() => void quitar()}>Quitar</button>
                </div>
            )}
        </li>
    );
}
