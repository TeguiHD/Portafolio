import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { ToolSeoContent } from "@/components/seo/ToolSeoContent";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolAccessProvider } from "@/components/tools/ToolAccessProvider";
import { resolveToolAccess } from "@/lib/tool-access.server";
import { datosDelDia } from "@/lib/chile/datos-dia.server";
import { breadcrumbSchema, faqPageSchema, type BreadcrumbTrail, type JsonLdObject } from "@/lib/seo/schemas";
import { DatosDelDiaProvider } from "./IndicadoresContext";

/**
 * El layout de las herramientas chilenas: el mismo de las demás (JSON-LD, migas, acceso decidido en el servidor, guía y
 * preguntas) y lo que la herramienta necesita del día (UF, IPC, la fecha), traído en el servidor: así va en el HTML.
 */
export async function LayoutChileno({ slug, trail, aplicacion, children }: {
    slug: string;
    /** Calculados en el layout de cada herramienta con su propio SLUG (lo exige pnpm seo:audit). */
    trail: BreadcrumbTrail;
    aplicacion: JsonLdObject;
    children: ReactNode;
}) {
    const faq = faqPageSchema(slug);
    const [access, dia] = await Promise.all([resolveToolAccess(slug), datosDelDia(slug)]);
    return (
        <>
            <JsonLd schema={[breadcrumbSchema(trail), aplicacion, ...(faq ? [faq] : [])]} />
            <Breadcrumbs trail={trail} />
            <ToolAccessProvider value={{ isAuthorized: access.isAuthorized, accessType: access.accessType, toolName: access.toolName }}>
                <DatosDelDiaProvider value={dia}>{children}</DatosDelDiaProvider>
            </ToolAccessProvider>
            <ToolSeoContent slug={slug} />
        </>
    );
}
