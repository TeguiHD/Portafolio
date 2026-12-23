import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { INCRUSTABLES } from "@/lib/chile/incrustables";
import { resolveToolAccess } from "@/lib/tool-access.server";
import { datosDelDia } from "@/lib/chile/datos-dia.server";
import { SITE_URL } from "@/lib/seo/metadata";
import { DatosDelDiaProvider } from "@/components/tools/chile/IndicadoresContext";
import { anioDe } from "@/modules/temporadas/calendario";
import { ValidadorRut } from "@/components/tools/chile/ValidadorRut";
import { ConversorIndicadores } from "@/components/tools/chile/ConversorIndicadores";
import { CalculadoraSueldo } from "@/components/tools/chile/CalculadoraSueldo";
import { CalculadoraHonorarios } from "@/components/tools/chile/CalculadoraHonorarios";
import { CalculadoraIva } from "@/components/tools/chile/CalculadoraIva";
import { CalculadoraFiniquito } from "@/components/tools/chile/CalculadoraFiniquito";
import { Notas } from "@/components/tools/chile/Notas";
import { HorasExtra } from "@/components/tools/chile/HorasExtra";
import { DiasHabiles } from "@/components/tools/chile/DiasHabiles";
import { FeriadosVacaciones } from "@/components/tools/chile/FeriadosVacaciones";
import { ReajusteIpc } from "@/components/tools/chile/ReajusteIpc";
import { TemaIncrustado } from "@/components/tools/chile/TemaIncrustado";
import "@/app/herramientas/tema-claro.css";
import "./insertar.css";

/**
 * La herramienta sola, para insertarla en otro sitio con un iframe (botón «Insertar en tu sitio»). Sin barra, sin pie
 * y sin el fondo de partículas; con el enlace de vuelta a la herramienta. La CSP de esta ruta permite que cualquier sitio
 * la incruste (src/proxy.ts). No se indexa: la página que cuenta es /herramientas/<slug>.
 */
const COMPONENTES: Record<string, () => ReactNode> = {
    impuestos: () => <CalculadoraIva />,
    rut: () => <ValidadorRut />,
    "uf-utm": () => <ConversorIndicadores />,
    "sueldo-liquido": () => <CalculadoraSueldo />,
    "boleta-honorarios": () => <CalculadoraHonorarios anioServidor={anioDe()} />,
    finiquito: () => <CalculadoraFiniquito />,
    "horas-extra": () => <HorasExtra />,
    "dias-habiles": () => <DiasHabiles />,
    feriados: () => <FeriadosVacaciones />,
    notas: () => <Notas />,
    "reajuste-ipc": () => <ReajusteIpc />,
};

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ tema?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const h = INCRUSTABLES[slug];
    if (!h) return {};
    return {
        title: { absolute: `${h.nombre} | devnico.cl` },
        robots: { index: false, follow: true },
        alternates: { canonical: `/herramientas/${slug}` },
    };
}

export default async function Insertar({ params, searchParams }: Props) {
    const { slug } = await params;
    const h = INCRUSTABLES[slug], componente = COMPONENTES[slug];
    if (!h || !componente) notFound();
    const [acceso, dia, { tema }] = await Promise.all([resolveToolAccess(slug), datosDelDia(slug), searchParams]);
    if (!acceso.isAuthorized) notFound();
    return (
        <DatosDelDiaProvider value={dia}>
            <TemaIncrustado tema={tema === "claro" ? "claro" : tema === "oscuro" ? "oscuro" : null} />
            <main className="insertado tools-workspace">
                <h1 className="insertado-titulo">{h.nombre}</h1>
                {componente()}
                <a className="insertado-firma" href={`${SITE_URL}/herramientas/${slug}`} target="_blank" rel="noopener">
                    {h.nombre}, de <b>devnico.cl</b> ↗
                </a>
            </main>
        </DatosDelDiaProvider>
    );
}
