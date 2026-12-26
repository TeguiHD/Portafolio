"use client";

/** La ley pide poder guardar una copia de lo que se aceptó: imprimir también guarda como PDF. */
export function Imprimir() { return <button type="button" onClick={() => window.print()}>Guardar una copia</button>; }
