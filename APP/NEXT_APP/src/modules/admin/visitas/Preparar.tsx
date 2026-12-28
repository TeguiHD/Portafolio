"use client";

import { useId, useState } from "react";
import { BOTON, CAMPO } from "@/app/admin/jobs/estilos";
import { LUGARES, enlacePublicado, marca, rutaPropia } from "@/lib/enlace-publicado";
import { copiarTexto } from "@/lib/tools/copiar";

/** Elegir la página y dónde se va a pegar; sale el enlace con su marca, listo para copiar. */
export function Preparar({ sitio, paginas }: { sitio: string; paginas: { ruta: string; nombre: string }[] }) {
    const id = useId(), [pagina, setPagina] = useState(paginas[0]?.ruta ?? "/"), [lugar, setLugar] = useState<string>(LUGARES[0].id), [nombre, setNombre] = useState(""), [copiado, setCopiado] = useState("");
    const ruta = rutaPropia(pagina, sitio), sugerido = marca(ruta?.split("/").at(-1) ?? "") || "portada", enlace = ruta ? enlacePublicado(sitio, ruta, lugar, nombre || sugerido) : "";
    return (
        <form className="vi-preparar" onSubmit={async (e) => { e.preventDefault(); if (enlace) setCopiado((await copiarTexto(enlace)) ? enlace : "no"); }}>
            <label htmlFor={`${id}-p`}>Página<input className={CAMPO} id={`${id}-p`} list={`${id}-l`} value={pagina} onChange={(e) => setPagina(e.target.value)} autoComplete="off" spellCheck={false} aria-invalid={!ruta || undefined} aria-describedby={ruta ? undefined : `${id}-e`} /></label>
            <datalist id={`${id}-l`}>{paginas.map((p) => <option key={p.ruta} value={p.ruta}>{p.nombre}</option>)}</datalist>
            <label htmlFor={`${id}-d`}>Dónde lo vas a pegar<select className={CAMPO} id={`${id}-d`} value={lugar} onChange={(e) => setLugar(e.target.value)}>{LUGARES.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select></label>
            <label htmlFor={`${id}-n`}>Nombre para reconocerlo<input className={CAMPO} id={`${id}-n`} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={sugerido} maxLength={60} autoComplete="off" /></label>
            {ruta ? <output htmlFor={`${id}-p ${id}-d ${id}-n`}>{enlace}</output> : <p id={`${id}-e`} role="alert">Tiene que ser una página pública de este sitio, como /juegos.</p>}
            <button type="submit" className={BOTON} disabled={!ruta}>{copiado && copiado === enlace ? "Copiado" : "Copiar enlace"}</button>
            <span role="status" className="sr-only">{copiado === "no" ? "No se pudo copiar" : copiado === enlace && enlace ? "Enlace copiado" : ""}</span>
        </form>
    );
}
