/** Entrega un archivo armado en la página, sin pasar por el servidor. */
export function bajar(datos: BlobPart, tipo: string, nombre: string) {
    const url = URL.createObjectURL(new Blob([datos], { type: tipo })), a = document.createElement("a");
    a.href = url; a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
