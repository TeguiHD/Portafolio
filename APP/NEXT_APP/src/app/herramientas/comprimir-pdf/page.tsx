"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { ComprimirPdf } from "@/components/tools/documentos/ComprimirPdf";

export default function Pagina() {
    return <PaginaHerramienta slug="comprimir-pdf" nombre="Comprimir PDF"><ComprimirPdf /></PaginaHerramienta>;
}
