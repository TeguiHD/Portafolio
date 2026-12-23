import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { Notas } from "@/components/tools/chile/Notas";

export default function Pagina() {
    return <PaginaChilena slug="notas" nombre="Calculadora de notas"><Notas /></PaginaChilena>;
}
