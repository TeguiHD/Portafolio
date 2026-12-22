"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { GrabarPantalla } from "@/components/tools/documentos/GrabarPantalla";

export default function Pagina() {
    return <PaginaHerramienta slug="grabar-pantalla" nombre="Grabar pantalla"><GrabarPantalla /></PaginaHerramienta>;
}
