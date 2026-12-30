"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { EditarWord } from "@/components/tools/word/EditarWord";
import "@/components/tools/mesa/mesa-dos.css";

export default function Pagina() {
    return <PaginaHerramienta slug="editar-word" nombre="Editar Word"><EditarWord /></PaginaHerramienta>;
}
