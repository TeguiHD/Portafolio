import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { CalculadoraFiniquito } from "@/components/tools/chile/CalculadoraFiniquito";

export default function Pagina() {
    return <PaginaChilena slug="finiquito" nombre="Calculadora de finiquito"><CalculadoraFiniquito /></PaginaChilena>;
}
