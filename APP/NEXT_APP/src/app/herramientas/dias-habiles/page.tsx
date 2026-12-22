import { PaginaChilena } from "@/components/tools/chile/PaginaChilena";
import { DiasHabiles } from "@/components/tools/chile/DiasHabiles";

export default function Pagina() {
    return <PaginaChilena slug="dias-habiles" nombre="Días hábiles y feriados"><DiasHabiles /></PaginaChilena>;
}
