"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { SlugIA } from "@/lib/ia";

/** El caso en su página: cada uno en su propio trozo de JavaScript, así una página no baja el código de los otros. */
const CASOS: Record<SlugIA, ComponentType> = {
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
