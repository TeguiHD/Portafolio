"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { Interruptor } from "@/components/tools/mesa/Interruptor";
import { IconoCopiar, useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolAccess } from "@/hooks/useToolAccess";
import { DNS_RECORD_TYPES, DNS_RESOLVER_NODES, type DnsRecordType } from "@/lib/tools/dns-resolvers";
import { ipConInversaPublica, limpiarEntradaDns, nombreReservado } from "@/lib/tools/dns-consulta";
import { TIPOS_RESUMEN, lecturaDelDominio, tiempoTtl, yaLoTienen, type ResumenDns } from "@/lib/tools/dns-resumen";
import type { NivelObservacion, Observacion, ResultadoDmarc, ResultadoSpf } from "@/lib/tools/dns-correo";
import "@/components/tools/chile/chile.css";

const SLUG = "dns", CADA_MS = 60_000, MAX_REPETICIONES = 30;
type Vista = "resumen" | "registros" | "correo";
const VISTAS: { valor: Vista; texto: string }[] = [{ valor: "resumen", texto: "Todo el dominio" }, { valor: "registros", texto: "Propagación" }, { valor: "correo", texto: "Correo" }];
const PARA: Record<Vista, string> = {
    resumen: "Lee de una vez los registros principales y dice quién administra el DNS y quién recibe el correo.",
    registros: "Pregunta el mismo registro a seis resolvedores públicos para ver si un cambio ya llegó. Con una IP se consulta su nombre inverso.",
    correo: "Lee el SPF y el DMARC, explica cada parte y avisa lo que puede mandar tus correos a spam.",
};

interface Nodo { id: string; name: string; ip: string; status: "success" | "error"; records: { value: string; ttl: number | null }[]; durationMs?: number; error?: string; noExiste?: boolean }
interface Propagacion { modo: "registros"; domain: string; reverseOf: string | null; type: DnsRecordType; summary: { successfulResolvers: number; consistentAnswers: boolean }; nodes: Nodo[] }
interface RevisionDeCorreo { modo: "correo"; domain: string; resolvers: string; spf: ResultadoSpf; dmarc: ResultadoDmarc }
type Respuesta = Propagacion | RevisionDeCorreo | ResumenDns;

const ERROR_DOMINIO = "Dominio inválido: escribe un nombre público como ejemplo.cl, o una IP para la consulta inversa.";

function nombreValido(nombre: string): boolean {
    if (!nombre || nombre.length > 253 || nombreReservado(nombre)) return false;
    // Igual que en el servidor: etiquetas con «_» (_dmarc, _sip._tcp) y TLD en punycode.
    return /^([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i.test(nombre);
}

/** Lo escrito → valor para la API. Los nombres con ñ o tildes pasan a punycode con el propio parser de URL. */
function prepararEntrada(texto: string): { ok: true; valor: string; esIp: boolean } | { ok: false; error: string } {
    const entrada = limpiarEntradaDns(texto);
    if (entrada.tipo === "ip") {
        return ipConInversaPublica(entrada)
            ? { ok: true, valor: entrada.ip, esIp: true }
            : { ok: false, error: "Esa IP es privada, de documentación o reservada: su nombre inverso no se publica en el DNS público." };
    }
    let nombre = entrada.nombre;
    if (/[^ -~]/.test(nombre)) {
        try { nombre = new URL(`http://${nombre}`).hostname; } catch { return { ok: false, error: ERROR_DOMINIO }; }
    }
    return nombreValido(nombre) ? { ok: true, valor: nombre, esIp: false } : { ok: false, error: ERROR_DOMINIO };
}

/** Lee la respuesta de /api/tools/dns. Si llega HTML (un 502 del proxy, por ejemplo) se dice en español y no «Unexpected token <». */
async function leerRespuesta<T>(respuesta: Response, respaldo: string): Promise<T> {
    let data: (T & { error?: string }) | null = null;
    try { data = await respuesta.json(); } catch { /* sin JSON: se usa el mensaje de respaldo */ }
    if (!respuesta.ok || !data) throw new Error(data?.error || (respuesta.status === 429 ? "Demasiadas consultas seguidas. Prueba de nuevo en un minuto." : respaldo));
    return data;
}

/** fetch falla con TypeError («Failed to fetch») cuando no hay red: eso se dice en español. */
function mensajeDeError(error: unknown, respaldo: string): string {
    if (error instanceof TypeError) return "No hubo conexión con el servidor. Revisa tu red e intenta de nuevo.";
    return error instanceof Error ? error.message : respaldo;
}

const NIVEL: Record<NivelObservacion, string> = { bien: "Bien", info: "Nota", atencion: "Atención", error: "Error" };

function Observaciones({ items }: { items: Observacion[] }) {
    return items.length ? <ul className="dn-observaciones">{items.map((o, i) => <li key={i} data-nivel={o.nivel}><b>{NIVEL[o.nivel]}.</b> {o.texto}</li>)}</ul> : null;
}
const Crudo = ({ registros, vacio }: { registros: string[]; vacio: string }) => registros.length ? <>{registros.map((r, i) => <p key={i} className="md-codigo dn-crudo">{r}</p>)}</> : <p className="cl-nota">{vacio}</p>;

function VistaResumen({ r }: { r: ResumenDns }) {
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    return (
        <>
            <ul className="dn-lectura">{lecturaDelDominio(r).map((f) => <li key={f}>{f}</li>)}</ul>
            {r.noExiste ? null : (
                <dl className="dn-registros">
                    {TIPOS_RESUMEN.map((t) => {
                        const filas = r.registros[t];
                        return (
                            <div key={t}>
                                <dt>{t}<small>{DNS_RECORD_TYPES.find((x) => x.id === t)?.desc}</small></dt>
                                <dd>
                                    {filas === null ? <span className="dn-vacio">No se pudo leer</span> : !filas.length ? <span className="dn-vacio">No tiene</span> : filas.map((f, i) => (
                                        <p key={i}><span>{f.value}</span>{f.ttl !== null ? <small>se guarda {tiempoTtl(f.ttl)}</small> : null}
                                            <button type="button" className="cl-copiar" aria-label={`Copiar ${f.value}`} onClick={() => void copiar(f.value, `${t}${i}`)}><IconoCopiar hecho={copiado === `${t}${i}`} /></button></p>
                                    ))}
                                    {t === "A" && r.inversa ? <p className="dn-vacio">Nombre del servidor: {r.inversa.nombre}</p> : null}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            )}
        </>
    );
}

function VistaPropagacion({ r, esperado }: { r: Propagacion; esperado: string }) {
    const tipo = DNS_RECORD_TYPES.find((t) => t.id === r.type), listos = yaLoTienen(r.nodes, esperado), con = esperado.trim() !== "";
    const responden = r.summary.successfulResolvers;
    return (
        <>
            <div className="md-cifra" role="status">
                <p className="md-rotulo">{r.reverseOf ? `Nombre inverso de ${r.reverseOf}` : `${r.type} de ${r.domain}`}</p>
                <p className="md-grande dn-cifra">{con ? `${listos} de ${r.nodes.length}` : responden === 0 ? "Sin respuesta" : r.summary.consistentAnswers ? "Todos coinciden" : "Aún no coinciden"}</p>
                <p className="md-ayuda">{con ? (listos === r.nodes.length ? "Todos tienen ya el valor que esperas: el cambio llegó." : "tienen el valor que esperas. Los demás guardan el anterior hasta que venza su plazo.")
                    : responden === 0 ? "Ningún resolvedor contestó. Vuelve a intentar en un momento." : r.summary.consistentAnswers ? `Contestaron ${responden} de ${r.nodes.length} con lo mismo.` : "Alguno todavía entrega un valor anterior, o el dominio responde distinto según de dónde le preguntan."}</p>
            </div>
            <ul className="dn-nodos">
                {r.nodes.map((n) => (
                    <li key={n.id} data-listo={con && yaLoTienen([n], esperado) ? "" : undefined}>
                        <p className="dn-nodo"><b>{n.name}</b><small>{n.ip}{n.status === "success" && n.durationMs !== undefined ? <span>{n.durationMs}&nbsp;ms</span> : null}</small></p>
                        <div>
                            {n.status === "error" ? <p className="dn-vacio">{n.error ?? "Consulta fallida"}</p>
                                : !n.records.length ? <p className="dn-vacio">{n.noExiste ? "Ese nombre no existe para este resolvedor. Revisa que esté bien escrito." : tipo?.vacio ?? "No tiene registros de este tipo."}</p>
                                    : n.records.map((x, i) => <p key={i} className="dn-valor">{x.value}{x.ttl !== null ? <small>vence en {tiempoTtl(x.ttl)}</small> : null}</p>)}
                        </div>
                    </li>
                ))}
            </ul>
            {tipo?.formato ? <p className="cl-nota">{tipo.formato}</p> : null}
        </>
    );
}

function VistaCorreo({ r }: { r: RevisionDeCorreo }) {
    const { spf, dmarc } = r;
    return (
        <>
            <section className="md-seccion" aria-labelledby="dns-spf"><h3 id="dns-spf">SPF: quién puede enviar correo por {r.domain}</h3>
                <Crudo registros={spf.registros} vacio={spf.estado === "error-consulta" ? "No se pudo leer." : "No tiene registro SPF."} />
                <Observaciones items={spf.observaciones} />
                {spf.terminos.length ? (
                    <dl className="dn-terminos">{spf.terminos.map((t, i) => {
                        const dentro = t.valor ? spf.consultas.incluidos.find((x) => x.dominio === t.valor?.toLowerCase().replace(/\.$/, "")) : undefined, total = t.consultas + (dentro?.consultas ?? 0);
                        return <div key={i}><dt>{t.texto}</dt><dd>{t.explicacion}{dentro?.nota ? ` (${dentro.nota})` : ""}{total ? <small>{total} {total === 1 ? "consulta" : "consultas"}</small> : null}</dd></div>;
                    })}</dl>
                ) : null}
                {spf.estado === "ok" ? <p className="cl-nota">Usa {spf.consultas.total} de las 10 consultas DNS permitidas{spf.consultas.completo ? "" : ", al menos: no se pudo seguir todo"}. La cuenta es aproximada: sigue cada include, sin expandir macros.</p> : null}
            </section>
            <section className="md-seccion" aria-labelledby="dns-dmarc"><h3 id="dns-dmarc">DMARC: qué hacer con los correos falsos</h3>
                <Crudo registros={dmarc.registros} vacio={dmarc.estado === "error-consulta" ? "No se pudo leer." : `No tiene registro DMARC en ${dmarc.nombre}.`} />
                <Observaciones items={dmarc.observaciones} />
                {dmarc.filas.length ? <dl className="dn-terminos">{dmarc.filas.map((f) => <div key={f.termino}><dt>{f.termino}</dt><dd>{f.explicacion}</dd></div>)}</dl> : null}
                <p className="cl-nota">El tercer registro, DKIM, no se puede revisar sin su selector: está en el TXT de selector._domainkey.{r.domain}.</p>
            </section>
        </>
    );
}

export default function VerificadorDns() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const [nombre, setNombre] = useState("devnico.cl"), [vista, setVista] = useState<Vista>("resumen"), [tipo, setTipo] = useState<DnsRecordType>("A");
    const [esperado, setEsperado] = useState(""), [repetir, setRepetir] = useState(false), [veces, setVeces] = useState(0);
    const [respuesta, setRespuesta] = useState<Respuesta | null>(null), [cargando, setCargando] = useState(false), [error, setError] = useState<string | null>(null);
    const turno = useRef<AbortController | null>(null);
    useEffect(() => () => turno.current?.abort(), []);

    const consultar = useCallback(async (texto: string, que: Vista, registro: DnsRecordType, callado = false) => {
        const entrada = prepararEntrada(texto);
        if (!entrada.ok) { setError(entrada.error); return; }
        // Con una IP solo tiene sentido la consulta inversa; el tipo elegido para los dominios no cambia.
        const v: Vista = entrada.esIp ? "registros" : que, t = entrada.esIp ? "PTR" : registro;
        turno.current?.abort();
        const corte = new AbortController(); turno.current = corte;
        setError(null); setCargando(true); if (entrada.esIp) setVista("registros");
        if (!callado) { setRespuesta(null); setVeces(0); }
        try {
            const r = await leerRespuesta<Respuesta>(await fetch(`/api/tools/dns?domain=${encodeURIComponent(entrada.valor)}${v === "registros" ? `&type=${t}` : `&modo=${v}`}`, { cache: "no-store", signal: corte.signal }), "No se pudo consultar el DNS.");
            if (turno.current === corte) setRespuesta(r);
        } catch (e) {
            if (turno.current === corte) { setError(mensajeDeError(e, "No se pudo consultar el DNS.")); setRepetir(false); }
        } finally { if (turno.current === corte) setCargando(false); }
    }, []);

    // Un enlace compartido (?dominio=ejemplo.cl&ver=correo&tipo=MX) consulta al abrir.
    useEffect(() => {
        const q = new URLSearchParams(window.location.search), d = q.get("dominio")?.slice(0, 253);
        if (!d) return;
        const v = VISTAS.find((x) => x.valor === q.get("ver"))?.valor ?? "resumen", t = DNS_RECORD_TYPES.find((x) => x.id === q.get("tipo")?.toUpperCase())?.id ?? "A";
        setNombre(d); setVista(v); setTipo(t); void consultar(d, v, t);
    }, [consultar]);

    const propagacion = respuesta?.modo === "registros" ? respuesta : null;
    const completo = propagacion !== null && esperado.trim() !== "" && yaLoTienen(propagacion.nodes, esperado) === propagacion.nodes.length;
    // Vuelve a preguntar cada minuto mientras la página esté a la vista, hasta que todos lo tengan.
    useEffect(() => {
        if (!repetir || !propagacion || completo || veces >= MAX_REPETICIONES) return;
        const reloj = setTimeout(() => {
            setVeces((n) => n + 1);
            if (document.visibilityState === "visible") void consultar(propagacion.reverseOf ?? propagacion.domain, "registros", propagacion.type, true);
        }, CADA_MS);
        return () => clearTimeout(reloj);
    }, [repetir, propagacion, completo, veces, consultar]);

    const enviar = (e: FormEvent) => {
        e.preventDefault();
        if (!nombre.trim()) { setError("Escribe un dominio o una IP."); return; }
        try {
            const url = new URL(window.location.href);
            url.search = ""; url.searchParams.set("dominio", nombre.trim()); url.searchParams.set("ver", vista); if (vista === "registros") url.searchParams.set("tipo", tipo);
            window.history.replaceState(null, "", url);
        } catch { /* la dirección compartible es un extra */ }
        void consultar(nombre, vista, tipo);
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Verificador DNS"} />;

    const entrada = (
        <form className="dn-form" noValidate onSubmit={enviar}>
            <LadoCabecera titulo="Qué revisas" />
            <Campo htmlFor="dns-nombre" etiqueta="Dominio o IP" ayuda="también vale una URL o un correo">
                <input id="dns-nombre" className="cl-entrada" name="dominio" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" enterKeyHint="search" spellCheck={false} maxLength={253} placeholder="ejemplo.cl"
                    value={nombre} aria-invalid={error ? true : undefined} aria-describedby={error ? "dns-error" : undefined} onChange={(e) => { setNombre(e.target.value); setError(null); }} />
                {error ? <p id="dns-error" className="cl-estado cl-mal" role="alert">{error}</p> : null}
            </Campo>
            <Selector etiqueta="Qué ver" valor={vista} alCambiar={(v) => { setVista(v); if (respuesta && nombre.trim()) void consultar(nombre, v, tipo); }} opciones={VISTAS} />
            <p className="cl-nota">{PARA[vista]}</p>
            {vista === "registros" ? (
                <>
                    <Campo htmlFor="dns-tipo" etiqueta="Tipo de registro">
                        <select id="dns-tipo" className="cl-entrada" value={tipo} onChange={(e) => setTipo(e.target.value as DnsRecordType)}>{DNS_RECORD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name}: {t.desc}</option>)}</select>
                    </Campo>
                    <Campo htmlFor="dns-esperado" etiqueta="Valor nuevo que esperas" ayuda="opcional">
                        <input id="dns-esperado" className="cl-entrada" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={500} placeholder="190.12.34.56" value={esperado} onChange={(e) => setEsperado(e.target.value)} />
                    </Campo>
                    {esperado.trim() ? <Interruptor activo={repetir} alCambiar={(v) => { setRepetir(v); setVeces(0); }}>Volver a revisar cada minuto hasta que llegue a todos</Interruptor> : null}
                </>
            ) : null}
            <div className="md-fila-acciones"><button type="submit" className="md-accion" data-principal aria-disabled={cargando || undefined}>{cargando ? "Consultando…" : "Consultar"}</button></div>
        </form>
    );
    const resultado = (
        <>
            <LadoCabecera titulo={respuesta ? (respuesta.modo === "registros" && respuesta.reverseOf) || respuesta.domain : "Resultado"} />
            <p className="sr-solo" role="status">{cargando ? "Consultando el DNS" : respuesta ? "Resultado listo" : ""}</p>
            {respuesta?.modo === "resumen" ? <VistaResumen r={respuesta} /> : respuesta?.modo === "correo" ? <VistaCorreo r={respuesta} /> : respuesta ? <VistaPropagacion r={respuesta} esperado={esperado} />
                : <p className="cl-nota">{cargando ? "Consultando…" : `Aprieta «Consultar» para ver los registros. La propagación se compara en ${DNS_RESOLVER_NODES.map((n) => n.name.replace(" Public DNS", "").replace(" DNS", "")).join(", ").replace(/, ([^,]+)$/, " y $1")}.`}</p>}
            {repetir && propagacion && !completo ? <p className="cl-nota">{veces >= MAX_REPETICIONES ? "Se dejó de revisar tras media hora. Aprieta «Consultar» para seguir." : "Se vuelve a revisar cada minuto mientras esta página esté a la vista."}</p> : null}
            <Estado partes={[dondeSeProcesa(SLUG), respuesta?.modo === "resumen" ? `Leído desde ${respuesta.resolver}` : respuesta?.modo === "correo" ? `Leído desde ${respuesta.resolvers}` : ""]} />
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Verificador DNS" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
