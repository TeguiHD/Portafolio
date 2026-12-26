"use client";

import { useEffect, useState } from "react";
import { TRASPASO } from "./pedir";

/** En «Comparar tu CV»: ofrece la lectura con IA si el plan está abierto. Pregunta una vez, y recién con texto propio pegado. */
export function InvitarAlPlan({ cv, aviso }: { cv: string; aviso: string }) {
    const [abierto, setAbierto] = useState(false);
    useEffect(() => {
        let vivo = true;
        fetch("/api/plan/estado").then((r) => r.json() as Promise<{ abierto?: boolean }>).then((d) => { if (vivo) setAbierto(d.abierto === true); }).catch(() => undefined);
        return () => { vivo = false; };
    }, []);
    if (!abierto) return null;
    return <p className="cl-nota">Esto lo calcula tu navegador, gratis. Si quieres, una IA también puede leerlo y proponer cómo redactarlo mejor: <a href="/plan/leer" onClick={() => { try { sessionStorage.setItem(TRASPASO, JSON.stringify({ cv, aviso })); } catch { /* sin permiso: se pega de nuevo allá */ } }}>ver la lectura con IA</a>. Es un plan pagado.</p>;
}
