"use client";

import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { CalculadoraIva } from "@/components/tools/chile/CalculadoraIva";

export default function TaxCalculatorPage() {
    return <PaginaChilena slug="impuestos" nombre="Calculadora de IVA"><CalculadoraIva /></PaginaChilena>;
}
