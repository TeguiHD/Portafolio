"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { CodigoBarras } from "@/components/tools/barras/CodigoBarras";

export default function Pagina() {
    return <PaginaHerramienta slug="codigo-barras" nombre="Generador de código de barras"><CodigoBarras /></PaginaHerramienta>;
}
