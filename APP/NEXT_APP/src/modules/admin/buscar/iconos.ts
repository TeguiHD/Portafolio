import { ArrowLeftRight, Briefcase, CreditCard, FileText, Filter, Mail, NotebookPen, Package, Send, Users, Wallet, type LucideIcon } from "lucide-react";
import type { Tipo } from "./consulta";

export const ICONOS: Record<Tipo, LucideIcon> = {
    apunte: NotebookPen, cliente: Users, propuesta: FileText, contrato: Package, oportunidad: Filter, pago: Wallet, gasto: CreditCard, mensaje: Mail, postulacion: Send, oferta: Briefcase, movimiento: ArrowLeftRight,
};
