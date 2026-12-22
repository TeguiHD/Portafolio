"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { FirmarPdf } from "@/components/tools/documentos/FirmarPdf";

export default function Pagina() {
    return <PaginaHerramienta slug="firmar-pdf" nombre="Firmar PDF"><FirmarPdf /></PaginaHerramienta>;
}
