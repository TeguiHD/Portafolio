"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { CompararTextos } from "@/components/tools/documentos/CompararTextos";

export default function Pagina() {
    return <PaginaHerramienta slug="comparar-textos" nombre="Comparar textos"><CompararTextos /></PaginaHerramienta>;
}
