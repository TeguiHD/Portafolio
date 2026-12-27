"use client";

import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { CalculadoraSueldo } from "@/components/tools/chile/CalculadoraSueldo";
import { TablaSueldo } from "@/components/tools/chile/TablasChile";

export default function Pagina() {
    return <PaginaChilena slug="sueldo-liquido" nombre="Calculadora de sueldo líquido"><CalculadoraSueldo /><TablaSueldo /></PaginaChilena>;
}
