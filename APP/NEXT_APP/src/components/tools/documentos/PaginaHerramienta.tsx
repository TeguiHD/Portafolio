"use client";

import type { ReactNode } from "react";
import { ToolAccessBlocked } from "@/components/tools/ToolAccessBlocked";
import { ToolPageHeader } from "@/components/tools/ToolPageHeader";
import { useToolAccess } from "@/hooks/useToolAccess";
import "@/components/tools/chile/chile.css";
import "./documentos.css";

/** La página de una herramienta de documentos: el acceso, la cabecera y la mesa de trabajo. */
export function PaginaHerramienta({ slug, nombre, children }: { slug: string; nombre: string; children: ReactNode }) {
    const { isLoading, isAuthorized, accessType, toolName } = useToolAccess(slug);
    if (isLoading) return null;
    if (!isAuthorized) return <ToolAccessBlocked accessType={accessType} toolName={toolName || nombre} />;
    return (
        <div className="tool-page">
            <main className="tool-main pt-24 pb-12 sm:pt-28 sm:pb-16">
                <ToolPageHeader slug={slug} conDonde={false} />
                {children}
            </main>
        </div>
    );
}
