import type { CSSProperties } from "react";
import { tecnologias } from "@/modules/landing/portada/datos/tecnologias";

export interface Tecno { name: string; category: string }

/** El stack de Sobre mí: cada tecnología con su logo, y las que no lo tienen, como texto. */
export function StackVivo({ stack }: { stack: Tecno[] }) {
    const conLogo = stack.flatMap((s) => { const t = tecnologias.find((x) => x.name === s.name && x.path); return t ? [{ ...s, path: t.path!, color: t.color }] : []; });
    const sinLogo = stack.filter((s) => !conLogo.some((c) => c.name === s.name));
    return (
        <>
            <ul className="sm-logos" aria-label="Tecnologías con las que trabajo">
                {conLogo.map((t) => (
                    // Un logo blanco desaparecería en el tema claro: toma el color del texto.
                    <li key={t.name} style={{ "--c": t.color.toLowerCase() === "#ffffff" ? "var(--txt)" : t.color } as CSSProperties}>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.path} /></svg>
                        <span>{t.name}</span> <small>{t.category}</small>
                    </li>
                ))}
            </ul>
            {sinLogo.length ? <p className="sm-tambien">También: {sinLogo.map((s) => `${s.name} (${s.category})`).join(", ")}.</p> : null}
        </>
    );
}
