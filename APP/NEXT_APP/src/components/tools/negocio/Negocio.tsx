"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { Accion, Campo, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { useToolTracking } from "@/hooks/useDebounce";
import { useToolAccess } from "@/hooks/useToolAccess";
import type { FichaDominio } from "@/lib/tools/contacto/dominio.server";
import { conEnie, diceDominioLibre, formas, REDES, type Dominio } from "@/lib/tools/negocio/nombre";
import "@/components/tools/chile/chile.css";
import "./negocio.css";

const SLUG = "nombre-de-negocio", TERMINA = [".cl", ".com"] as const;
const nic = (d: string) => `https://www.nic.cl/registry/Whois.do?d=${encodeURIComponent(d)}`;
function Fila({ url, t, que, libre }: { url: string; t: string; que: string; libre?: boolean }) { return <li><a href={url} target="_blank" rel="noopener noreferrer"><b>{t}</b><span data-libre={libre || undefined}>{que}</span></a></li>; }

export function Negocio() {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(SLUG);
    const { trackImmediate } = useToolTracking(SLUG);
    const [texto, setTexto] = useState(""), [nombre, setNombre] = useState(""), [forma, setForma] = useState(""), [falla, setFalla] = useState(""), [sabe, setSabe] = useState<Record<string, Dominio>>({}), [hoy, setHoy] = useState(0), corta = useRef<AbortController | null>(null);
    useEffect(() => () => corta.current?.abort(), []);

    const mira = (f: string) => {
        corta.current?.abort(); const c = corta.current = new AbortController(); setForma(f); setHoy(Date.now());
        for (const fin of TERMINA) {
            const d = f + fin; if (sabe[d] && sabe[d] !== "falla" && sabe[d] !== "espera") continue; const pone = (x: Dominio) => { if (!c.signal.aborted) setSabe((s) => ({ ...s, [d]: x })); }; pone("espera");
            fetch("/api/tools/contacto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dominio: d }), signal: c.signal }).then(async (r) => pone(r.ok ? ((await r.json()) as FichaDominio) : "falla")).catch(() => pone("falla"));
        }
    };
    const revisa = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); const dado = String(new FormData(e.currentTarget).get("nombre") ?? "").trim(), l = formas(dado);
        if (!l.length) { setFalla("Escribe el nombre, con dos letras o más."); return; }
        setFalla(""); setNombre(dado); mira(l[0]!); trackImmediate("process", { type: "nombre" });
    };

    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || "¿Está libre el nombre de tu negocio?"} />;

    const enie = conEnie(nombre), entrada = (
        <>
            <LadoCabecera titulo="El nombre" />
            <form className="ng-forma" onSubmit={revisa} noValidate>
                <Campo htmlFor="ng-nombre" etiqueta="Cómo se llamaría"><input id="ng-nombre" name="nombre" className="cl-entrada" type="text" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={60} autoComplete="organization" enterKeyHint="search" aria-describedby="ng-aviso" aria-invalid={!!falla || undefined} /></Campo>
                <div className="md-fila-acciones"><Accion principal type="submit">Revisar</Accion></div>
            </form>
            <p id="ng-aviso" className="cl-estado cl-mal" role="alert">{falla}</p>
            {nombre ? <Campo htmlFor="ng-forma" etiqueta="Cómo iría escrito"><select id="ng-forma" className="cl-entrada" value={forma} onChange={(e) => mira(e.target.value)}>{formas(nombre).map((f) => <option key={f}>{f}</option>)}</select></Campo> : null}
            <p className="cl-nota">A este sitio llega solo el dominio que se consulta. En lo demás escribes tú, en la página de cada uno.</p>
        </>
    );
    const resultado = nombre ? (
        <>
            <LadoCabecera titulo="Dominio" />
            <ul className="ng-lista">
                {TERMINA.map((fin) => { const d = forma + fin, x = diceDominioLibre(d, sabe[d] ?? "espera", hoy); return <Fila key={d} url={fin === ".cl" ? nic(d) : `https://lookup.icann.org/es/lookup?name=${d}`} t={d} que={x.t} libre={x.libre} />; })}
                {enie ? <Fila url={nic(`${enie}.cl`)} t={`${enie}.cl`} que="Ver en NIC Chile" /> : null}
            </ul>
            <p className="cl-nota">Un .cl puede estar inscrito sin usarse: confírmalo en NIC Chile, que se abre al tocarlo.</p>
            <div className="md-seccion">
                <h3>Registros</h3>
                <ul className="ng-lista">
                    <Fila url="https://buscadormarcas.inapi.cl/Marca/BuscarMarca.aspx" t="Marcas registradas" que="Buscar en INAPI" />
                    <Fila url="https://www.registrodeempresasysociedades.cl/MarcaDominio.aspx" t="Empresas con ese nombre" que="Buscar en el Registro de Empresas" />
                </ul>
                <p className="cl-nota">Tener el dominio no da derecho a la marca, ni al revés.</p>
            </div>
            <div className="md-seccion">
                <h3>Redes</h3>
                <ul className="ng-lista">{REDES.map(({ red, url }) => <Fila key={red} url={url(forma)} t={red} que={`@${forma}`} />)}</ul>
                <p className="cl-nota">Si la página no existe, puede estar libre. Cada red reserva algunos nombres, y eso se sabe recién al pedirlo.</p>
            </div>
        </>
    ) : (
        <>
            <LadoCabecera titulo="Dónde se busca" />
            <ul className="dn-lectura">
                <li>El dominio, en .cl y .com.</li>
                <li>Las marcas registradas y las empresas ya creadas en Chile.</li>
                <li>Instagram, Facebook, TikTok, YouTube y LinkedIn.</li>
            </ul>
        </>
    );
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={SLUG} conDonde={false} />
                <MesaDos etiqueta="¿Está libre el nombre de tu negocio?" entrada={entrada} resultado={resultado} />
            </main>
        </div>
    );
}
