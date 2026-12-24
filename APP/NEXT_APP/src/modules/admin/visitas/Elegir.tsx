"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/** Un formulario GET que se manda solo al elegir. Sin JavaScript queda su botón. */
export function Elegir({ children, className }: { children: ReactNode; className?: string }) {
    const router = useRouter();
    return (
        <form className={className} method="get" onChange={(e) => { const q = new URLSearchParams([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])); router.replace(`?${q}`, { scroll: false }); }}>
            {children}<noscript><button type="submit">Ver</button></noscript>
        </form>
    );
}
