/**
 * Los personajes del amigo secreto: animalitos con antifaz, dibujados para el sitio. Son adorno (aria-hidden): quién es
 * quién lo dice siempre el texto de al lado.
 *
 * En el listado del grupo cada persona tiene la cara que le toca por su posición. En el chat se usa otra, al azar por
 * conversación (caras.ts): la del listado delataría a quien escribe.
 */
const ESPECIES = ["gato", "oso", "conejo", "raton"] as const;
/** El zorro es solo del narrador: ninguna persona del grupo lo tiene. */
export type Especie = (typeof ESPECIES)[number] | "zorro";
const COLORES = ["#5eead4", "#f472b6", "#a78bfa", "#7dd3fc", "#fbbf24", "#86efac", "#fca5a5", "#93c5fd"];
/** La voz del sitio en los globos: un zorro naranjo de hocico blanco, especie y color que no usa nadie del grupo. */
export const NARRADOR = { especie: "zorro" as Especie, color: "#fb923c" };

export function caraDe(posicion: number): { especie: Especie; color: string } {
    return { especie: ESPECIES[posicion % ESPECIES.length]!, color: COLORES[posicion % COLORES.length]! };
}

/** Las 24 del chat: las mezclas de animal y color que no salen nunca en el listado, para que nadie las confunda. */
export function caraDeChat(n: number): { especie: Especie; color: string } {
    const c = Math.floor(n / 3) % COLORES.length;
    return { especie: ESPECIES[(c + 1 + (n % 3)) % ESPECIES.length]!, color: COLORES[c]! };
}

function Orejas({ especie, color }: { especie: Especie; color: string }) {
    switch (especie) {
        case "gato": return <path d="M8 19 10 4l10 8zM40 19 38 4l-10 8z" fill={color} />;
        case "oso": return <><circle cx="11" cy="12" r="6" fill={color} /><circle cx="37" cy="12" r="6" fill={color} /></>;
        case "conejo": return <><ellipse cx="17" cy="9" rx="4" ry="9" fill={color} /><ellipse cx="31" cy="9" rx="4" ry="9" fill={color} /></>;
        case "raton": return <><circle cx="9" cy="14" r="8" fill={color} /><circle cx="39" cy="14" r="8" fill={color} /></>;
        case "zorro": return <path d="M5 22 8 2l14 10zM43 22 40 2 26 12z" fill={color} />;
    }
}

export function Personaje({ especie, color, tamano = 44, tenue = false }: { especie: Especie; color: string; tamano?: number; tenue?: boolean }) {
    return (
        <svg className="as-cara" width={tamano} height={tamano} viewBox="0 0 48 48" aria-hidden="true" focusable="false" data-tenue={tenue || undefined}>
            <Orejas especie={especie} color={color} />
            <circle cx="24" cy="27" r="17" fill={color} />
            {especie === "zorro" ? <ellipse cx="24" cy="38" rx="9" ry="5.5" fill="#fff7ed" /> : null}
            <path d="M7 22h34v6c0 3-3 5-7 5-4 0-6-3-10-3s-6 3-10 3c-4 0-7-2-7-5z" fill="#0b1220" />
            <circle cx="17" cy="27" r="2.6" fill="#fff" />
            <circle cx="31" cy="27" r="2.6" fill="#fff" />
            <path d="M21 38q3 3 6 0" stroke="#0b1220" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
    );
}

/** Un globo de diálogo con su personaje al lado. `mio`: el de quien mira, a la derecha. */
export function Globo({ cara, mio = false, className = "", children }: { cara: { especie: Especie; color: string }; mio?: boolean; className?: string; children: React.ReactNode }) {
    return (
        <div className={mio ? "as-fila as-mia" : "as-fila"}>
            <Personaje {...cara} />
            <div className={`as-globo ${className}`.trim()}>{children}</div>
        </div>
    );
}
