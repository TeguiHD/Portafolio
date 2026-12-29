import { getDefaultPublicToolCatalog } from "@/lib/tool-registry";
import { FAMILIAS } from "@/lib/familias-herramientas";
import { CajonesHerramientas, type Familia } from "./CajonesHerramientas";

/** Las herramientas por familia, tal como están en el registro. Van todas en el HTML: sirven también a quien no ejecuta JavaScript. */
export function Herramientas() {
    const todas = getDefaultPublicToolCatalog();
    const familias: Familia[] = FAMILIAS.map((id) => ({ id, tools: todas.filter((t) => t.category === id).map(({ slug, name, description }) => ({ slug, name, description })) }));
    return <CajonesHerramientas familias={familias} total={todas.length} />;
}
