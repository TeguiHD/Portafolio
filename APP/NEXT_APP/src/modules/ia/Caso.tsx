"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { SlugIA } from "@/lib/ia";

/** El caso en su página: cada uno en su propio trozo de JavaScript, así una página no baja el código de los otros. */
const CASOS: Record<SlugIA, ComponentType> = {
    subtitula: dynamic(() => import("./subtitula/Subtitula").then((m) => m.Subtitula)),
    "letra-chica": dynamic(() => import("./letra-chica/LetraChica").then((m) => m.LetraChica)),
    angulo: dynamic(() => import("./angulo/Angulo").then((m) => m.Angulo)),
    subraya: dynamic(() => import("./subraya/Subraya").then((m) => m.Subraya)),
    traduce: dynamic(() => import("./traduce/Traduce").then((m) => m.Traduce)),
    trino: dynamic(() => import("./trino/Trino").then((m) => m.Trino)),
    colorea: dynamic(() => import("./colorea/Colorea").then((m) => m.Colorea)),
    "sin-manos": dynamic(() => import("./sin-manos/SinManos").then((m) => m.SinManos)),
    oido: dynamic(() => import("./oido/Oido").then((m) => m.Oido)),
    limpia: dynamic(() => import("./limpia/Limpia").then((m) => m.Limpia)),
    encuentra: dynamic(() => import("./encuentra/Encuentra").then((m) => m.Encuentra)),
    titere: dynamic(() => import("./titere/Titere").then((m) => m.Titere)),
    recorta: dynamic(() => import("./recorta/Recorta").then((m) => m.Recorta)),
    boleta: dynamic(() => import("./boleta/Boleta").then((m) => m.Boleta)),
    cuenta: dynamic(() => import("./cuenta/Cuenta").then((m) => m.Cuenta)),
    voz: dynamic(() => import("./voz/Voz").then((m) => m.Voz)),
    lapiz: dynamic(() => import("./lapiz/Lapiz").then((m) => m.Lapiz)),
    relieve: dynamic(() => import("./relieve/Relieve").then((m) => m.Relieve)),
    tararea: dynamic(() => import("./tararea/Tararea").then((m) => m.Tararea)),
};

export function Caso({ slug }: { slug: SlugIA }) {
    const Componente = CASOS[slug];
    return <Componente />;
}
