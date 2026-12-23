"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { CensurarImagen } from "@/components/tools/censura/CensurarImagen";

export default function Pagina() {
    return <PaginaHerramienta slug="censurar-imagen" nombre="Censurar una imagen"><CensurarImagen /></PaginaHerramienta>;
}
