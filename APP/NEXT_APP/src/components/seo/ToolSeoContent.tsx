/**
 * Lo que se lee debajo de una herramienta: su estudio y su guía, en filas que se abren. Va debajo y no encima porque quien llega
 * viene a usarla, y entero en el HTML para los buscadores.
 */
import Link from "next/link";
import { Compartir } from "@/components/Compartir";
import { ComoSeHizo, Fuentes } from "@/components/tools/ComoSeHizo";
import { estudioDe } from "@/lib/como-se-hizo";
import { getToolCopy } from "@/lib/seo/tools-copy";
import { getToolSeo } from "@/lib/seo/tools-content";
import { getDefaultToolBySlug } from "@/lib/tool-registry";
import { Fila } from "@/modules/registro/Fila";

export function ToolSeoContent({ slug }: { slug: string }) {
    const copy = getToolCopy(slug), estudio = estudioDe(slug);
    if (!copy && !estudio) return null;
    const { h1 } = getToolSeo(slug);
    // En las chilenas la fuente es parte del resultado: queda a la vista.
    const chilena = getDefaultToolBySlug(slug)?.category === "chile";
    return (
        <section className="tool-estudio" aria-label={`Más sobre ${h1}`}>
            {estudio ? <ComoSeHizo estudio={estudio} conFuentes={!chilena} /> : null}
            {copy ? (
                <Fila id="guia" titulo="Guía de uso y preguntas frecuentes">
                    <p>{copy.intro}</p>
                    <h3>{h1}, paso a paso</h3>
                    <ol>{copy.steps.map((p) => <li key={p.title}><b>{p.title}</b> {p.body}</li>)}</ol>
                    <h3>Para qué se usa</h3>
                    <ul>{copy.useCases.map((u) => <li key={u.title}><b>{u.title}</b> {u.body}</li>)}</ul>
                    <h3>Preguntas frecuentes</h3>
                    <dl>{copy.faq.map((f) => <div key={f.question}><dt>{f.question}</dt><dd>{f.answer}</dd></div>)}</dl>
                </Fila>
            ) : null}
            {chilena && estudio?.fuentes.length ? <div className="tool-fuentes"><h2>Fuentes</h2><Fuentes fuentes={estudio.fuentes} /></div> : null}
            <p className="tool-estudio-pie">
                <Compartir ruta={`/herramientas/${slug}`} titulo={h1} />
                {slug === "qr" ? <Link href="/ar">QR con realidad aumentada: formatos, compatibilidad y ejemplo</Link> : null}
            </p>
        </section>
    );
}
