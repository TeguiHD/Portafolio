import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { CalculadoraHonorarios } from "@/components/tools/chile/CalculadoraHonorarios";
import { TablaHonorarios } from "@/components/tools/chile/TablasChile";
import { anioDe } from "@/modules/temporadas/calendario";

// Componente de servidor: el año que recibe la calculadora es el del servidor, igual en el HTML y al hidratar.
export default function Pagina() {
    return <PaginaChilena slug="boleta-honorarios" nombre="Calculadora de boleta de honorarios"><CalculadoraHonorarios anioServidor={anioDe()} /><TablaHonorarios /></PaginaChilena>;
}
