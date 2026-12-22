const Trazo = ({ d, t = 18 }: { d: string; t?: number }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const Asa = () => <Trazo d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />;
export const Arriba = () => <Trazo d="m6 14 6-6 6 6" />;
export const Abajo = () => <Trazo d="m6 10 6 6 6-6" />;
export const Izquierda = () => <Trazo d="m14 6-6 6 6 6" />;
export const Derecha = () => <Trazo d="m10 6 6 6-6 6" />;
export const Girar = () => <Trazo d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" />;
export const Quitar = () => <Trazo d="M6 6l12 12M18 6 6 18" />;
