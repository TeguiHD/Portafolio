import { escena } from "./escenas";

/** Para la portada de investigación y el blog: Tomé, 2023, con lo marcado encima de lo que se quemó. */
const E = escena("tome-2023", "tipica"), ALTO = Math.round((E.lado * 220) / 504);
export const IncendioChico = () => (
    <svg className="fg-chica" viewBox={`0 ${Math.round((E.lado - ALTO) / 2)} ${E.lado} ${ALTO}`} aria-hidden="true">
        <path className="fg-mar" d={E.mar} fillRule="evenodd" /><path className="fg-antes" d={E.antes} fillRule="evenodd" /><path className="fg-nuevo" d={E.nuevo} fillRule="evenodd" /><path className="fg-marca" d={E.modelo} fillRule="evenodd" />
    </svg>
);
