"use client";

import { useDeferredValue, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { cuantas } from "@/components/tools/documentos/abrir";
import { calcular, DECISIONES, queAprender, type Cumple, type Medida } from "@/lib/empleos/calce";
import { enComun, leerCv, tituloDelAviso } from "@/lib/empleos/cv-texto";
import { nombreHabilidad } from "@/lib/empleos/habilidades";
import { leerSueldo } from "@/lib/empleos/sueldo-oferta";
import { InvitarAlPlan } from "@/modules/plan/Invitar";
import { AVISO, CV } from "./ejemplo";
import "./comparar-cv.css";

const SLUG = "comparar-cv", TOPE = 60_000;
/**
 * El mes con que se cuentan los años de un trabajo que sigue. El HTML sale con uno fijo y al despertar se usa el de la visita: si
 * cada lado mirara su reloj, con el cambio de mes React encontraría otro texto y volvería a dibujar la página entera.
 */
const MES_DEL_HTML = "2026-12", sinCambios = () => () => {}, mesDeHoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const DICHO: Record<Cumple, string> = { si: "Está en tu CV", parcial: "A medias", no: "No está", revisar: "Revísalo tú" };
const GRUPOS = [["excluyente", "Lo que exige"], ["deseable", "Lo que prefiere"], ["funcion", "Lo que harías"]] as const;
const lista = (l: string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(l);
const FALLA: Record<string, string> = {
    escaneo: "Ese PDF es una imagen: no trae letras, y un sistema de selección tampoco puede leerlo. Expórtalo de nuevo como PDF desde Word, Google Docs o Canva.",
    clave: "Ese PDF pide contraseña. Guárdalo sin ella y vuelve a abrirlo.", danado: "No se pudo abrir: el archivo viene dañado.", tipo: "Abre un PDF, un Word (.docx) o un archivo de texto.", vacio: "Ese archivo no trae texto.", grande: "Ese archivo es demasiado grande para ser un CV.",
};

function Fila({ x, cv }: { x: Medida; cv: string }) {
    const comun = x.cumple === "revisar" ? enComun(x.texto, cv) : [];
    return (
        <li data-cumple={x.cumple}>
            <b>{DICHO[x.cumple]}</b>
            <div>
                <p>{x.texto}</p>
                {x.evidencia.length ? <small>{lista(x.evidencia)}</small> : null}
                {comun.length ? <small>Tu CV también dice {lista(comun.map((w) => `«${w}»`))}.</small> : x.nota ? <small>{x.nota}.</small> : null}
            </div>
        </li>
    );
}

export function CompararCv() {
    const { copiado, copiar } = useCopiarHerramienta(SLUG);
    const [cv, setCv] = useState(CV), [aviso, setAviso] = useState(AVISO), [dicho, setDicho] = useState(""), [leyendo, setLeyendo] = useState(false), archivo = useRef<HTMLInputElement>(null);
    const dcv = useDeferredValue(cv), daviso = useDeferredValue(aviso), ejemplo = cv === CV && aviso === AVISO;
    const leido = useMemo(() => leerCv(dcv), [dcv]), mes = useSyncExternalStore(sinCambios, mesDeHoy, () => MES_DEL_HTML);
    const r = useMemo(() => (dcv.trim().length < 40 || daviso.trim().length < 40 ? null : calcular(leido.cv, { titulo: tituloDelAviso(daviso), texto: daviso, tieneSueldo: leerSueldo(daviso) !== null }, new Date(`${mes}-15T12:00:00`))), [leido, dcv, daviso, mes]);
    const aprender = useMemo(() => (r ? queAprender(r, r.coinciden).slice(0, 3) : []), [r]);
    const abrir = async (f: File | undefined) => {
        if (!f || leyendo) return;
        setLeyendo(true); setDicho(`Leyendo ${f.name}…`);
        try {
            const { abrirDocumento } = await import("@/modules/ia/subraya/documentos"), d = await abrirDocumento(f, f.name);
            setCv(d.paginas.join("\n").slice(0, TOPE)); setDicho(d.paginas.length > 3 ? `Son ${d.paginas.length} páginas: para la mayoría de los cargos conviene una o dos.` : "");
        } catch (e) { setDicho(FALLA[(e as { causa?: string }).causa ?? ""] ?? "No se pudo leer. Revisa tu conexión: la primera vez hay que bajar el lector de PDF."); } finally { setLeyendo(false); }
    };
    const { experiencias, idiomas } = leido.cv, medibles = r?.exigencias.filter((x) => x.cumple !== "revisar") ?? [], bien = medibles.filter((x) => x.cumple === "si").length;
    const resumen = () => r ? [`${DECISIONES[r.decision]}. ${r.motivo}`, ...GRUPOS.flatMap(([tipo, titulo]) => { const l = r.exigencias.filter((x) => x.tipo === tipo); return l.length ? ["", titulo, ...l.map((x) => `- ${DICHO[x.cumple]}: ${x.texto}${x.nota ? ` (${x.nota})` : ""}`)] : []; }), ...(r.alertas.length ? ["", "Ojo con este aviso", ...r.alertas.map((a) => `- ${a.titulo}. ${a.detalle}`)] : [])].join("\n") : "";

    const entrada = (
        <>
            <LadoCabecera titulo="Tu CV">
                <Accion disabled={leyendo} onClick={() => archivo.current?.click()}>Abrir PDF o Word</Accion>
                <Accion disabled={!cv} onClick={() => { setCv(""); setDicho(""); }}>Borrar</Accion>
            </LadoCabecera>
            <input ref={archivo} type="file" name="cv" accept=".pdf,.docx,.txt,application/pdf,text/plain" className="sr-only" tabIndex={-1} aria-label="Elegir el archivo de tu CV" onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ""; }} />
            <textarea className="md-texto cvo-texto" aria-label="Tu CV" value={cv} maxLength={TOPE} placeholder="Pega aquí el texto de tu CV, o abre el archivo." onChange={(e) => { setCv(e.target.value); setDicho(""); }} />
            <p className="cl-estado" role="status">{dicho}</p>
            {dcv.trim().length >= 40 ? (
                <details className="cvo-leido">
                    <summary>{experiencias.length ? `${experiencias.length === 1 ? "Se leyó" : "Se leyeron"} ${cuantas(experiencias.length, "trabajo", "trabajos")}${r ? `, ${r.aniosCv.toLocaleString("es-CL")} ${r.aniosCv === 1 ? "año" : "años"} en total` : ""}` : "No se reconoció ningún trabajo con fechas"}</summary>
                    {experiencias.length ? <ul>{experiencias.map((e, i) => <li key={i}>{e.cargo || "Sin cargo"}{e.empresa && e.empresa !== e.cargo ? `, ${e.empresa}` : ""}: {e.desde} a {e.actual ? "hoy" : e.hasta}</li>)}</ul> : <p>Escribe el período de cada trabajo en una línea, como «marzo 2022 – hoy», y ponle títulos a las secciones: Experiencia, Estudios, Habilidades.</p>}
                    <p>{idiomas.length ? `Idiomas: ${lista(idiomas.map((i) => `${i.idioma} (${i.nivel})`))}.` : "No se encontraron idiomas."} Si algo no calza, corrígelo arriba: a un sistema de selección le va a costar lo mismo.</p>
                </details>
            ) : null}
            <LadoCabecera titulo="El aviso"><Accion disabled={!aviso} onClick={() => setAviso("")}>Borrar</Accion></LadoCabecera>
            <textarea className="md-texto cvo-texto" aria-label="El aviso de trabajo" value={aviso} maxLength={TOPE} placeholder="Copia el aviso entero desde el portal y pégalo aquí." onChange={(e) => setAviso(e.target.value)} />
        </>
    );
    const resultado = !r ? (
        <><LadoCabecera titulo="Qué tanto calzan" /><p className="cl-nota">Pega tu CV y el aviso para compararlos.</p><Estado partes={[dondeSeProcesa(SLUG)]} /></>
    ) : (
        <>
            <LadoCabecera titulo="Qué tanto calzan">
                {ejemplo ? <Accion principal onClick={() => { setCv(""); setAviso(""); }}>Empezar con lo mío</Accion> : <Accion onClick={() => void copiar(resumen(), "resumen")}>{copiado === "resumen" ? "Copiado" : "Copiar el resultado"}</Accion>}
            </LadoCabecera>
            <div className="cvo-fallo" data-decision={r.decision} role="status">
                <p><strong>{DECISIONES[r.decision]}</strong>{medibles.length ? <span>Tu CV muestra {bien} de {cuantas(medibles.length, "cosa que se puede", "cosas que se pueden")} comprobar</span> : null}</p>
                <p>{r.motivo}</p>
                {ejemplo ? <p className="cl-nota">Esto es un ejemplo inventado.</p> : null}
            </div>
            {GRUPOS.map(([tipo, titulo]) => { const l = r.exigencias.filter((x) => x.tipo === tipo); return l.length ? <section key={tipo} className="cvo-grupo"><h3>{titulo}</h3><ul className="cvo-lista">{l.map((x) => <Fila key={x.id} x={x} cv={dcv} />)}</ul></section> : null; })}
            {r.destacar.length ? <section className="cvo-grupo"><h3>Muéstralo antes</h3><p>Lo pide el aviso y tu CV lo respalda, pero no está en tu título ni en tu resumen: {lista(r.destacar.map(nombreHabilidad))}. Nómbralo ahí, con las mismas palabras del aviso.</p></section> : null}
            {aprender.length ? <section className="cvo-grupo"><h3>Qué aprender primero</h3><ul>{aprender.map((a) => <li key={a.id}>{a.guia ? <a href={a.guia} target="_blank" rel="noopener noreferrer">{a.nombre}</a> : a.nombre}, cerca de {a.horas} horas{a.base ? ` si ya usas ${a.base}` : ""}. {a.practica}</li>)}</ul></section> : null}
            {r.alertas.length ? <section className="cvo-grupo"><h3>Ojo con este aviso</h3><ul>{r.alertas.map((a) => <li key={a.id}><b>{a.titulo}.</b> {a.detalle}</li>)}</ul></section> : null}
            {ejemplo ? null : <InvitarAlPlan cv={cv} aviso={aviso} />}
            <Estado partes={[dondeSeProcesa(SLUG), "No se guarda: al cerrar la página se borra"]} />
        </>
    );
    return <MesaDos etiqueta="Comparar tu CV con un aviso" entrada={entrada} resultado={resultado} />;
}
