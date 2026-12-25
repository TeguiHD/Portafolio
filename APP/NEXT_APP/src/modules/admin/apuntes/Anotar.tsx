"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Captura } from "./Captura";
import { alAnotar, avisarNuevo, type PedidoAnotar } from "./eventos";
import { nombrar } from "./texto";
import "./apuntes.css";

/** La ventana para anotar sin salir de donde se está (tecla «n», el buscador o la ficha de un cliente). */
export function Anotar() {
    const dialogo = useRef<HTMLDialogElement>(null), router = useRouter(), [pedido, setPedido] = useState<(PedidoAnotar & { vez: number }) | null>(null);
    useEffect(() => alAnotar((p) => { 
        // Si se cerró sin guardar, al volver a abrirla sigue lo escrito.
        setPedido((a) => (a && !p.texto && a.cliente?.id === p.cliente?.id ? a : { ...p, vez: (a?.vez ?? 0) + 1 }));
         const d = dialogo.current; if (d && !d.open) d.showModal();
    }), []);
    return (
        <dialog ref={dialogo} className="ad-dialogo ap-anotar" aria-labelledby="ap-anotar-t" {...{ closedby: "any" }}>
            <header><h2 id="ap-anotar-t">{pedido?.cliente ? `Anotar en ${pedido.cliente.nombre}` : "Anotar"}</h2><button type="button" className="ad-icono" onClick={() => dialogo.current?.close()} aria-label="Cerrar"><X size={18} aria-hidden="true" /></button></header>
            {pedido ? <Captura key={pedido.vez} inicial={pedido.texto} clientId={pedido.cliente?.id} foco alGuardar={(a) => {
                dialogo.current?.close(); avisarNuevo();
                toast.success("Guardado en Apuntes", { description: nombrar(a), action: { label: "Abrir", onClick: () => router.push(`/admin/apuntes?ver=${a.id}`) } });
            }} /> : null}
        </dialog>
    );
}
