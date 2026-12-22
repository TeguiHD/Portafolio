"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { ImagenesPdf } from "@/components/tools/documentos/ImagenesPdf";

export default function Pagina() {
    return <PaginaHerramienta slug="imagenes-a-pdf" nombre="Imágenes a PDF"><ImagenesPdf /></PaginaHerramienta>;
}
