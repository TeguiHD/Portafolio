"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { UnirPdf } from "@/components/tools/documentos/UnirPdf";

export default function Pagina() {
    return <PaginaHerramienta slug="unir-pdf" nombre="Unir PDF"><UnirPdf /></PaginaHerramienta>;
}
