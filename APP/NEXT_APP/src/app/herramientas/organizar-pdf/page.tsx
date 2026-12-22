"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { OrganizarPdf } from "@/components/tools/documentos/OrganizarPdf";

export default function Pagina() {
    return <PaginaHerramienta slug="organizar-pdf" nombre="Ordenar y dividir PDF"><OrganizarPdf /></PaginaHerramienta>;
}
