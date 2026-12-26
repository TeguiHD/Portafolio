"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { CompararCv } from "@/components/tools/cv/CompararCv";

export default function Pagina() {
    return <PaginaHerramienta slug="comparar-cv" nombre="Comparar tu CV con un aviso"><CompararCv /></PaginaHerramienta>;
}
