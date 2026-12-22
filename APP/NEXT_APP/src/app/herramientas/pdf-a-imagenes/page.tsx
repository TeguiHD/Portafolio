"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { PdfImagenes } from "@/components/tools/documentos/PdfImagenes";

export default function Pagina() {
    return <PaginaHerramienta slug="pdf-a-imagenes" nombre="PDF a imágenes"><PdfImagenes /></PaginaHerramienta>;
}
