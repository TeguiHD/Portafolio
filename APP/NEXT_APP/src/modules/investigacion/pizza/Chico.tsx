import { acierta, PRIMERAS } from "./noches";

/** Para la portada de investigación y el blog: cuarenta noches al azar. */
export const PizzaChica = () => <div className="pz-noches pz-chica" aria-hidden="true">{PRIMERAS.slice(0, 40).map((x) => <i key={x} data-si={acierta(x, 3) || undefined} />)}</div>;
