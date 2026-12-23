"use client";

import { PaginaHerramienta } from "@/components/tools/documentos/PaginaHerramienta";
import { DividirGastos } from "@/components/tools/gastos/DividirGastos";

export default function Pagina() {
    return <PaginaHerramienta slug="dividir-gastos" nombre="Dividir gastos"><DividirGastos /></PaginaHerramienta>;
}
