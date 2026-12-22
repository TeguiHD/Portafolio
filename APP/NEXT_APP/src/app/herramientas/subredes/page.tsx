"use client";

import { useEffect, useMemo, useState } from "react";
import { ToolPageHeader, dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { usePlanificadorVlsm } from "@/components/tools/red/PlanificadorVlsm";
import { IconoCopiar, useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolAccess } from "@/hooks/useToolAccess";
import { MAX_PARTES, calculateIPv4Subnet, calculateIPv6Subnet, dividirRed, estaDentro, leerRed, versionDe } from "@/lib/tools/subredes";
import "@/components/tools/chile/chile.css";

const SLUG = "subredes";
type Modo = "red" | "dividir" | "vlsm";
const MODOS: { valor: Modo; texto: string }[] = [{ valor: "red", texto: "Ver una red" }, { valor: "dividir", texto: "Dividirla" }, { valor: "vlsm", texto: "Repartir por equipos" }];
const COMUNES = [8, 16, 24, 25, 26, 27, 28, 29, 30, 32];
const EJEMPLOS = { 4: { ip: "192.168.1.0", prefijo: "24" }, 6: { ip: "2001:db8::", prefijo: "48" } };
const cl = new Intl.NumberFormat("es-CL");
/** 2^40 no se lee escrito entero: desde un billón se muestra como potencia. */
const cantidad = (n: bigint) => { const bits = n.toString(2).length - 1; return n < 1_000_000_000_000n ? cl.format(n) : `2^${bits}`; };

export default function CalculadoraDeSubredes() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const [modo, setModo] = useState<Modo>("red");
    const [ip, setIp] = useState(EJEMPLOS[4].ip), [prefijo, setPrefijo] = useState(EJEMPLOS[4].prefijo), [partes, setPartes] = useState("26"), [otra, setOtra] = useState("");
    const { copiado, fallo, copiar } = useCopiarHerramienta(SLUG);
    const vlsm = usePlanificadorVlsm(SLUG);
    // Un enlace compartido: ?red=10.0.0.0/20
    useEffect(() => { const r = new URLSearchParams(window.location.search).get("red")?.slice(0, 60); if (r) escribirIp(r); }, []);

    const sola = leerRed(ip).ip, version = versionDe(sola), v = version ?? (ip.includes(":") ? 6 : 4), tope = v === 4 ? 32 : 128;
    const n = /^\d{1,3}$/.test(prefijo.trim()) ? Number(prefijo) : NaN, prefijoMalo = prefijo.trim() !== "" && !(n <= tope), valida = version !== null && n <= tope;
    /** El prefijo o la máscara que venga junto a la IP manda sobre el otro campo. */
    function escribirIp(texto: string) {
        const t = texto.trimStart().replace(/\s*\/\s*/, "/"), r = leerRed(t);
        setIp(t); if (r.prefijo !== null) setPrefijo(String(r.prefijo));
    }
    // Si se cambia el prefijo en su campo, lo escrito tras la IP deja de mandar: se quita.
    const cambiarPrefijo = (t: string) => { setPrefijo(t); if (ip !== sola) setIp(sola); };
    const r4 = useMemo(() => (valida && version === 4 ? calculateIPv4Subnet(sola, n) : null), [valida, version, sola, n]);
    const r6 = useMemo(() => (valida && version === 6 ? calculateIPv6Subnet(sola, n) : null), [valida, version, sola, n]);
    const nuevo = /^\d{1,3}$/.test(partes.trim()) ? Number(partes) : NaN, division = useMemo(() => (modo === "dividir" && valida ? dividirRed(sola, n, nuevo) : null), [modo, valida, sola, n, nuevo]);
    const consultada = leerRed(otra).ip, dentro = valida && otra.trim() ? estaDentro(consultada, sola, n) : null;

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Calculadora de subredes"} />;

    const red = r4 ? `${r4.networkAddress}/${n}` : r6 ? `${r6.networkAddress}/${n}` : null;
    const campos = (
        <>
            <Campo htmlFor="subred-ip" etiqueta="Dirección IP" ayuda="con su prefijo o su máscara, si quieres">
                <input id="subred-ip" className="cl-entrada" type="text" value={ip} placeholder={EJEMPLOS[v].ip} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={50} aria-invalid={(sola !== "" && !version) || undefined} aria-describedby="subred-ip-error" onChange={(e) => escribirIp(e.target.value)} />
                <p id="subred-ip-error" className="cl-estado cl-mal" role="status">{sola !== "" && !version ? (v === 4 ? "IPv4 no válida: cuatro números de 0 a 255 separados por puntos, sin ceros a la izquierda." : "IPv6 no válida: hasta ocho grupos hexadecimales separados por «:», con un solo «::».") : ""}</p>
            </Campo>
            <Campo htmlFor="subred-prefijo" etiqueta="Prefijo CIDR">
                <input id="subred-prefijo" className="cl-entrada cl-chica" type="number" inputMode="numeric" min={0} max={tope} value={prefijo} aria-invalid={prefijoMalo || undefined} aria-describedby="subred-prefijo-error" onChange={(e) => cambiarPrefijo(e.target.value)} />
                <p id="subred-prefijo-error" className="cl-estado cl-mal" role="status">{prefijoMalo ? `El prefijo IPv${v} va de 0 a ${tope}.` : ""}</p>
            </Campo>
            {v === 4 ? <div className="md-selector md-fichas sb-prefijos" role="group" aria-label="Prefijos comunes">{COMUNES.map((c) => <button key={c} type="button" aria-pressed={n === c} onClick={() => cambiarPrefijo(String(c))}>/{c}</button>)}</div> : null}
        </>
    );
    const entrada = (
        <>
            <LadoCabecera titulo="Tu red">{modo !== "vlsm" ? <Accion onClick={() => { const e = EJEMPLOS[v === 4 ? 6 : 4]; setIp(e.ip); setPrefijo(e.prefijo); setPartes(v === 4 ? "64" : "26"); setOtra(""); }}>Ejemplo IPv{v === 4 ? 6 : 4}</Accion> : null}</LadoCabecera>
            <Selector etiqueta="Qué necesitas" valor={modo} alCambiar={setModo} opciones={MODOS} />
            {modo === "vlsm" ? vlsm.entrada : campos}
            {modo === "dividir" ? <Campo htmlFor="subred-partes" etiqueta="Dividir en redes de prefijo"><input id="subred-partes" className="cl-entrada cl-chica" type="number" inputMode="numeric" min={valida ? n : 0} max={tope} value={partes} onChange={(e) => setPartes(e.target.value)} /></Campo> : null}
            {modo === "red" ? (
                <Campo htmlFor="subred-otra" etiqueta="¿Esta IP está dentro?" ayuda="opcional">
                    <input id="subred-otra" className="cl-entrada" type="text" value={otra} placeholder={v === 4 ? "192.168.1.77" : "2001:db8:0:1::5"} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={50} onChange={(e) => setOtra(e.target.value)} />
                    <p className={`cl-estado${dentro === false ? " cl-mal" : ""}`} role="status">{!otra.trim() || !red ? "" : dentro === true ? `Sí, está dentro de ${red}.` : dentro === false ? `No, queda fuera de ${red}.` : versionDe(consultada) ? "Es de la otra versión de IP." : "Termina de escribir la dirección."}</p>
                </Campo>
            ) : null}
        </>
    );
    const fila = (nombre: string, valor: string | null, nota?: string) => (
        <div className="cl-fila" key={nombre}><dt>{nombre}</dt><dd>{valor === null ? <span className="dn-vacio">{nota}</span> : <><span className="sb-dato">{valor}</span><button type="button" className="cl-copiar" aria-label={`Copiar ${nombre.toLowerCase()}`} onClick={() => void copiar(valor, nombre)}><IconoCopiar hecho={copiado === nombre} /></button></>}</dd></div>
    );
    const resultado = modo === "vlsm" ? vlsm.resultado : (
        <>
            <LadoCabecera titulo={modo === "dividir" ? "Las partes" : "La red"}>
                {modo === "dividir" && division ? <Accion onClick={() => void copiar(division.partes.map((p) => p.red).join("\n"), "partes")}>{copiado === "partes" ? "Copiadas" : "Copiar lista"}</Accion> : red ? <Accion onClick={() => void copiar(red, "red")}>{copiado === "red" ? "Copiada" : "Copiar red"}</Accion> : null}
            </LadoCabecera>
            <p className="cl-estado" role="status">{fallo ? "No se pudo copiar: selecciona el texto y cópialo a mano." : ""}</p>
            {!red ? <p className="cl-nota">Escribe una dirección y su prefijo.</p> : modo === "dividir" ? (
                division ? (
                    <>
                        <div className="md-cifra" aria-live="polite"><p className="md-rotulo">{red} en redes /{nuevo}</p><p className="md-grande">{cantidad(division.total)}</p><p className="md-ayuda">{division.total === 1n ? "parte: es la misma red" : v === 4 ? `partes, con ${cl.format(calculateIPv4Subnet(sola, nuevo).usableHosts)} equipos cada una` : "partes iguales"}</p></div>
                        <div className="sb-tabla" role="region" aria-label={`Partes de ${red}`} tabIndex={0}>
                            <table>
                                <thead><tr><th scope="col">Red</th><th scope="col">Primera</th><th scope="col">Última</th>{v === 4 ? <th scope="col">Broadcast</th> : null}</tr></thead>
                                <tbody>{division.partes.map((p) => <tr key={p.red}><th scope="row">{p.red}</th><td>{p.primero}</td><td>{p.ultimo}</td>{v === 4 ? <td>{p.broadcast ?? "No tiene"}</td> : null}</tr>)}</tbody>
                            </table>
                        </div>
                        {division.total > BigInt(MAX_PARTES) ? <p className="cl-nota">Se muestran las primeras {MAX_PARTES}.</p> : null}
                    </>
                ) : <p className="cl-nota">El prefijo de las partes va de {n} a {tope}: mientras más grande el número, más chica cada red.</p>
            ) : r4 ? (
                <>
                    <div className="md-cifra" aria-live="polite"><p className="md-rotulo">{red}</p><p className="md-grande">{cl.format(r4.usableHosts)}</p><p className="md-ayuda">{r4.usableHosts === 1 ? "dirección para un equipo" : "direcciones para equipos"}. {r4.rango === "Pública" ? "Es una red pública." : `Tipo de red: ${r4.rango.charAt(0).toLowerCase()}${r4.rango.slice(1)}.`}</p></div>
                    <dl className="cl-filas" data-cortas="">
                        {fila("Dirección de red", r4.networkAddress)}
                        {fila("Primera utilizable", r4.firstUsable)}
                        {fila("Última utilizable", r4.lastUsable)}
                        {fila("Broadcast", n >= 31 ? null : r4.broadcastAddress, `No tiene en un /${n}`)}
                        {fila("Máscara", r4.subnetMask)}
                        {fila("Máscara wildcard", r4.wildcardMask)}
                    </dl>
                    {n >= 31 ? <p className="cl-nota">{n === 31 ? "Un /31 es un enlace punto a punto (RFC 3021): sus 2 direcciones son de equipos y no hay red ni broadcast reservados." : "Un /32 es una sola dirección: la de un equipo, por ejemplo una IP fija en una regla de firewall."}</p> : null}
                    <div className="md-seccion">
                        <h3>En bits: {n} de red y {32 - n} de equipo</h3>
                        <div className="sb-bits" role="img" aria-label={`${n} bits de red y ${32 - n} de equipo`}>{Array.from({ length: 32 }, (_, i) => <span key={i} data-red={i < n || undefined}>{r4.networkBinary.replace(/\./g, "")[i]}</span>)}</div>
                        <p className="cl-nota">Clase {r4.ipClass}, en la división antigua por clases.</p>
                    </div>
                </>
            ) : r6 ? (
                <>
                    <div className="md-cifra" aria-live="polite"><p className="md-rotulo">{red}</p><p className="md-grande">{cantidad(1n << BigInt(128 - n))}</p><p className="md-ayuda">direcciones{n <= 64 ? `, o ${cantidad(1n << BigInt(64 - n))} ${n === 64 ? "red" : "redes"} /64` : ""}</p></div>
                    <dl className="cl-filas" data-cortas="">{fila("Dirección de red", r6.networkAddress)}{fila("Última dirección", r6.lastAddress)}{fila("Red sin abreviar", r6.networkFull)}{fila("Última sin abreviar", r6.lastAddressFull)}</dl>
                    <p className="cl-nota">En IPv6 no hay broadcast, y cada red de equipos usa un /64 para que la configuración automática funcione (RFC 4291).</p>
                </>
            ) : null}
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="Calculadora de subredes" entrada={entrada} resultado={<>{resultado}<Estado partes={[dondeSeProcesa(SLUG)]} /></>} />
            </main>
        </div>
    );
}
