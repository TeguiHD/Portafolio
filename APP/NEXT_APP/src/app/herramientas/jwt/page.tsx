"use client";

import { ToolPageHeader } from "@/components/tools/ToolPageHeader";

import { useState, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useToolAccess } from "@/hooks/useToolAccess";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { bytesDeBase64, infoAlg, verificarFirmaJwt, type ResultadoFirma } from "@/lib/jwt-verificar";
import { Accion, Estado, LadoCabecera, MesaDos, Selector } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import "@/components/tools/chile/chile.css";
import { fechaHora } from "@/lib/fecha-hora";

/**
 * Con lo que abre el decodificador y a lo que vuelve «Volver al ejemplo»: HS256 firmado con el secreto
 * «secreto-de-ejemplo», payload { sub: "cliente-42", name: "Ana Pérez", rol: "lectura", iat: 2025-11-28, exp: 2100 }
 * (nunca vence). Se puede verificar escribiendo ese secreto.
 */
const JWT_EJEMPLO = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJjbGllbnRlLTQyIiwibmFtZSI6IkFuYSBQw6lyZXoiLCJyb2wiOiJsZWN0dXJhIiwiaWF0IjoxNzY0Mjg4MDAwLCJleHAiOjQxMDI0NDQ4MDB9.WH6tRBsWjz-HMi-_Xh-c-pMNrX7FkUCau8I56cQA5BM";

interface JWTHeader {
    alg?: string;
    typ?: string;
    [key: string]: unknown;
}

interface JWTPayload {
    iss?: string;
    sub?: string;
    aud?: string | string[];
    exp?: number;
    nbf?: number;
    iat?: number;
    jti?: string;
    [key: string]: unknown;
}

/**
 * Decodifica una parte base64url del token a texto UTF-8. Todo ocurre en el navegador: la verificación
 * de firma (jwt-verificar.ts) usa WebCrypto y tampoco envía nada.
 */
function base64UrlDecode(str: string): string {
    // Límite para que un texto gigante no bloquee la pestaña.
    if (str.length > 100000) throw new Error("es demasiado largo");
    let bytes: Uint8Array;
    try { bytes = bytesDeBase64(str); } catch { throw new Error("no es base64url válido"); }
    return new TextDecoder().decode(bytes);
}

const ALGS_SOPORTADOS = "HS256/384/512, RS256/384/512, PS256/384/512 y ES256/384/512";

/** Texto y tono de cada resultado de verificación (el tono es el color de la tinta, sin cajas). */
function vistaResultado(r: ResultadoFirma): { titulo: string; clase: string; detalle?: string } {
    switch (r.estado) {
        case "valida": return { titulo: "✓ Firma válida", clase: "md-ok" };
        case "invalida": return { titulo: "✗ Firma no válida", clase: "md-mal", detalle: r.detalle ?? "El contenido fue alterado o la clave no es la que firmó el token." };
        case "no-soportado": return { titulo: "Algoritmo no soportado", clase: "md-mal", detalle: `alg: ${r.alg}. Se pueden verificar ${ALGS_SOPORTADOS}.` };
        case "sin-firma": return { titulo: "alg: none (sin firma)", clase: "md-mal", detalle: `Cualquiera pudo fabricar este token; un servidor nunca debería aceptarlo.${r.detalle ? ` ${r.detalle}` : ""}` };
        case "error": return { titulo: "No se pudo verificar", clase: "md-mal", detalle: r.mensaje };
    }
}

/** El aviso depende del claim: exp pasado = expirado; nbf futuro = aún no válido; iat futuro = emitido en el futuro. */
function formatTimestamp(ts: unknown, claim: "iat" | "exp" | "nbf" = "exp"): string {
    // RFC 7519: son segundos desde 1970 (NumericDate). Un texto o un valor en milisegundos daban «Invalid Date» o el año 55000.
    if (typeof ts !== "number" || !Number.isFinite(ts)) return `${JSON.stringify(ts)} (no es un número: debería ser segundos desde 1970)`;
    if (Math.abs(ts) > 1e11) return `${ts} (parece estar en milisegundos: el estándar usa segundos, sería ${fechaHora(ts, { segundos: true, zona: "propia" })})`;
    try {
        const date = new Date(ts * 1000);
        const now = new Date();
        const diff = date.getTime() - now.getTime();
        const expired = diff < 0;
        const relative = expired ? "hace " : "en ";
        const absDiff = Math.abs(diff);
        const minutes = Math.floor(absDiff / 60000);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        let relStr = "";
        if (days > 0) relStr = `${relative}${days}d ${hours % 24}h`;
        else if (hours > 0) relStr = `${relative}${hours}h ${minutes % 60}m`;
        else relStr = `${relative}${minutes}m`;

        const aviso = claim === "exp" && expired ? "expirado, " : claim === "nbf" && !expired ? "aún no válido, " : claim === "iat" && !expired ? "emitido en el futuro, " : "";
        return `${fechaHora(date, { segundos: true, zona: "propia" })} (${aviso}${relStr})`;
    } catch {
        return String(ts);
    }
}

export default function JwtDecoderPage() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess("jwt");
    const [token, setToken] = useState(JWT_EJEMPLO);
    // Las fechas dependen del reloj y de la zona horaria de quien mira: se escriben recién en el navegador (si el servidor
    // las escribía con su hora, no coincidían con las del navegador y React rehacía la página: error de hidratación).
    const enNavegador = useSyncExternalStore(() => () => {}, () => true, () => false);
    const fecha = (ts: unknown, claim: "iat" | "exp" | "nbf") => (enNavegador ? formatTimestamp(ts, claim) : "…");
    const { copiado, fallo, copiar } = useCopiarHerramienta("jwt");
    const [secreto, setSecreto] = useState("");
    const [codificacion, setCodificacion] = useState<"utf8" | "base64">("utf8");
    const [clavePublica, setClavePublica] = useState("");
    const [verificando, setVerificando] = useState(false);
    // El resultado guarda para qué token y clave se calculó: si cambia cualquiera, deja de mostrarse.
    const [verificacion, setVerificacion] = useState<{ para: string; r: ResultadoFirma } | null>(null);

    // Se aceptan tokens copiados de una cabecera («Authorization: Bearer …»), entre comillas (de un JSON o un .env)
    // y con espacios o saltos de línea en medio.
    const limpio = token.trim()
        .replace(/^Authorization\s*:\s*/i, "")
        .replace(/^Bearer\s+/i, "")
        .replace(/^(["'`])([\s\S]*)\1$/, "$2")
        .replace(/\s+/g, "");
    const decoded = useMemo(() => {
        if (!limpio) return null;

        const parts = limpio.split(".");
        if (parts.length === 5) return { error: "Es un JWE (token cifrado): su contenido no se puede leer sin la clave de descifrado." };
        if (parts.length !== 3) return { error: "Token JWT inválido. Debe tener 3 partes separadas por puntos." };

        // Cada parte por separado: así el error dice cuál está mal en vez de un mensaje del motor en inglés.
        const leerParte = (texto: string, nombre: string): { ok: true; valor: unknown } | { ok: false; error: string } => {
            let json: string;
            try { json = base64UrlDecode(texto); } catch (e) { return { ok: false, error: `${nombre} ${e instanceof Error ? e.message : "no se pudo leer"}.` }; }
            try { return { ok: true, valor: JSON.parse(json) }; } catch { return { ok: false, error: `${nombre} no es JSON válido. ¿Copiaste el token completo?` }; }
        };
        const h = leerParte(parts[0], "El header");
        if (!h.ok) return { error: h.error };
        const p = leerParte(parts[1], "El payload");
        if (!p.ok) return { error: p.error };
        return { header: h.valor as JWTHeader, payload: p.valor as JWTPayload, signature: parts[2], error: null };
    }, [limpio]);

    const alg = decoded && !decoded.error ? infoAlg(decoded.header?.alg) : null;
    const familia = alg && alg !== "none" ? alg.familia : null;
    const claveActual = familia === "HS" ? `${codificacion}:${secreto}` : clavePublica;
    const entradas = `${limpio}\u0000${claveActual}`;
    const resultado = verificacion?.para === entradas ? verificacion.r : null;
    const puedeVerificar = familia === "HS" ? secreto.length > 0 : clavePublica.trim().length > 0;

    const verificar = async () => {
        if (!decoded || decoded.error || !decoded.header || !familia || !puedeVerificar) return;
        const [h, p, f] = limpio.split(".");
        setVerificando(true);
        const r = await verificarFirmaJwt([h, p, f], decoded.header, familia === "HS" ? { tipo: "secreto", texto: secreto, codificacion } : { tipo: "publica", texto: clavePublica });
        setVerificacion({ para: entradas, r });
        setVerificando(false);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#0F1724] flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-accent-1 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!isAuthorized) {
        return <ToolAccessBlocked accessType={accessType} toolName={toolName || "Decodificador JWT"} />;
    }

    const ok = decoded && !decoded.error ? decoded : null;
    const partes = limpio.split(".");
    const verResultado = (v: { titulo: string; clase: string; detalle?: string }, extra?: ReactNode, rol?: "alert") => (
        <div role={rol} className="md-campo">
            <p className={`cl-estado ${v.clase}`} style={{ margin: 0 }}>{v.titulo}</p>
            {v.detalle && <p className="cl-nota">{v.detalle}</p>}
            {extra}
        </div>
    );

    const entrada = (
        <>
            <LadoCabecera titulo="Tu token">
                <Accion onClick={() => setToken("")}>Borrar</Accion>
                <Accion onClick={() => { setToken(JWT_EJEMPLO); setSecreto(""); setClavePublica(""); setCodificacion("utf8"); }}>Volver al ejemplo</Accion>
            </LadoCabecera>
            <div className="md-campo">
                <label htmlFor="jwt-token" className="md-etiqueta">Pega tu token JWT:</label>
                <textarea id="jwt-token" value={token} onChange={(e) => setToken(e.target.value)} placeholder="eyJhbGciOi…" rows={6} className="md-texto" style={{ minHeight: "7lh" }} spellCheck={false} />
            </div>
            {ok ? (
                <section aria-labelledby="jwt-firma" className="md-seccion">
                    <h3 id="jwt-firma">Firma <span className="cl-nota" style={{ fontWeight: 400 }}>alg: {String(ok.header?.alg ?? "sin alg")}</span></h3>
                    {(typeof ok.header?.jku === "string" || typeof ok.header?.x5u === "string") && <p className="cl-nota">El token indica una URL de donde sacar la clave (jku/x5u). Aquí no se descarga: pega tú la clave que esperas.</p>}
                    {ok.header?.jwk !== undefined && <p className="cl-nota">La cabecera trae su propia clave (jwk). No la uses para verificar: quien fabrica el token puede poner ahí la suya.</p>}
                    {alg === "none" || alg === null ? (
                        <div aria-live="polite">{verResultado(vistaResultado(alg === "none" ? { estado: "sin-firma", detalle: ok.signature ? "Trae una firma igual, pero con alg none un servidor no la revisaría." : undefined } : { estado: "no-soportado", alg: typeof ok.header?.alg === "string" ? ok.header.alg : "sin alg" }))}</div>
                    ) : (
                        <form className="md-campo" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); void verificar(); }}>
                            {familia === "HS" ? (
                                <>
                                    <div className="md-campo">
                                        <label htmlFor="jwt-secreto" className="md-etiqueta">Secreto compartido</label>
                                        <input id="jwt-secreto" type="text" value={secreto} onChange={(e) => setSecreto(e.target.value)} autoComplete="off" spellCheck={false} className="cl-entrada cl-chica" style={{ fontFamily: "var(--mono, monospace)" }} />
                                    </div>
                                    {limpio === JWT_EJEMPLO ? <p className="cl-nota">El ejemplo se firmó con el secreto «secreto-de-ejemplo»: escríbelo y verifica.</p> : null}
                                    <Selector etiqueta="El secreto está en" valor={codificacion} alCambiar={setCodificacion} opciones={[{ valor: "utf8", texto: "Texto (UTF-8)" }, { valor: "base64", texto: "Base64 o base64url" }]} />
                                </>
                            ) : (
                                <div className="md-campo">
                                    <label htmlFor="jwt-clave-publica" className="md-etiqueta">Clave pública (PEM o JWK)</label>
                                    <textarea id="jwt-clave-publica" value={clavePublica} onChange={(e) => setClavePublica(e.target.value)} rows={5} spellCheck={false} aria-describedby="jwt-clave-ayuda" placeholder={"-----BEGIN PUBLIC KEY-----\n…\n-----END PUBLIC KEY-----"} className="md-texto" style={{ minHeight: "6lh" }} />
                                    <p id="jwt-clave-ayuda" className="cl-nota">
                                        {familia === "ES" ? `Clave EC de la curva ${alg.bits === 512 ? "P-521" : `P-${alg.bits}`}` : "Clave RSA"} en PEM «BEGIN PUBLIC KEY», como JWK o como JWKS{typeof ok.header?.kid === "string" ? ` (se usa la de kid «${ok.header.kid}»)` : ""}.
                                    </p>
                                </div>
                            )}
                            <div className="md-fila-acciones">
                                <button type="submit" className="md-accion" data-principal="" disabled={!puedeVerificar || verificando}>{verificando ? "Verificando…" : "Verificar firma"}</button>
                            </div>
                            <div aria-live="polite">
                                {resultado && verResultado(vistaResultado(resultado), "avisos" in resultado ? resultado.avisos.map((aviso) => <p key={aviso} className="cl-nota">{aviso}</p>) : null, resultado.estado === "error" ? "alert" : undefined)}
                            </div>
                        </form>
                    )}
                </section>
            ) : null}
        </>
    );

    const resultadoLado = (
        <>
            <LadoCabecera titulo="Contenido">
                {ok ? <Accion onClick={() => void copiar(JSON.stringify(ok.header, null, 2), "header")} aria-label="Copiar header">{copiado === "header" ? "Copiado" : "Copiar header"}</Accion> : null}
                {ok ? <Accion onClick={() => void copiar(JSON.stringify(ok.payload, null, 2), "payload")} aria-label="Copiar payload">{copiado === "payload" ? "Copiado" : "Copiar payload"}</Accion> : null}
            </LadoCabecera>
            {!decoded ? <p className="cl-estado" role="status">Pega un token para leerlo.</p> : decoded.error ? (
                <p role="alert" className="cl-estado cl-mal">{decoded.error}</p>
            ) : ok ? (
                <>
                    <div className="md-campo">
                        <p className="md-etiqueta">Estructura del token</p>
                        <p className="md-codigo" style={{ margin: 0 }}>
                            <span className="jt-null">{partes[0]}</span><span>.</span><span className="jt-boolean">{partes[1]}</span><span>.</span><span className="jt-string">{partes[2] || "vacía"}</span>
                        </p>
                    </div>
                    <div className="md-campo">
                        <p className="md-etiqueta">Header (JOSE)</p>
                        <pre className="md-codigo">{JSON.stringify(ok.header, null, 2)}</pre>
                    </div>
                    <div className="md-campo">
                        <p className="md-etiqueta">Payload (Claims)</p>
                        <pre className="md-codigo">{JSON.stringify(ok.payload, null, 2)}</pre>
                    </div>
                    {(ok.payload?.exp != null || ok.payload?.iat != null || ok.payload?.nbf != null) && (
                        <dl className="cl-filas" aria-label="Fechas del token">
                            {ok.payload?.iat != null && <div className="cl-fila"><dt>iat (emitido)</dt><dd style={{ fontSize: 15 }}>{fecha(ok.payload.iat, "iat")}</dd></div>}
                            {ok.payload?.exp != null && <div className="cl-fila"><dt>exp (expira)</dt><dd style={{ fontSize: 15 }}>{fecha(ok.payload.exp, "exp")}</dd></div>}
                            {ok.payload?.nbf != null && <div className="cl-fila"><dt>nbf (no antes de)</dt><dd style={{ fontSize: 15 }}>{fecha(ok.payload.nbf, "nbf")}</dd></div>}
                        </dl>
                    )}
                </>
            ) : null}
            {ok ? <p className="sr-solo" aria-live="polite">{`Token leído: ${String(ok.header?.alg ?? "sin alg")}, ${Object.keys(ok.payload ?? {}).length} datos en el payload.`}</p> : null}
            <p className="cl-estado" role="status">{copiado ? "Copiado." : fallo ? "No se pudo copiar." : ""}</p>
            <Estado partes={[dondeSeProcesa("jwt"), "la firma se verifica con WebCrypto en esta pestaña", "la clave nunca sale de tu navegador"]} />
        </>
    );

    return (
        <div className="tool-page">
            <main className="tool-main pt-20 pb-12 sm:pt-24 sm:pb-16">
                <ToolPageHeader slug="jwt" conDonde={false} />
                <MesaDos etiqueta="Decodificador JWT" entrada={entrada} resultado={resultadoLado} />
            </main>
        </div>
    );
}
