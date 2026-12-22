import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { FeriadosVacaciones } from "@/components/tools/chile/FeriadosVacaciones";

export default function Pagina() {
    return <PaginaChilena slug="feriados" nombre="Feriados y vacaciones"><FeriadosVacaciones /></PaginaChilena>;
}
