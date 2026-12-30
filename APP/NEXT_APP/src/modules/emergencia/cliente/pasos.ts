/**
 * Un paso por pantalla en el teléfono. Sin este programa los mismos pasos salen uno bajo el otro: aquí solo se ponen al lado y se agregan los botones.
 * En pantallas anchas caben todos juntos y el mando no se ve.
 */
export function pasos(): void {
    document.documentElement.classList.add("js");
    for (const l of document.querySelectorAll<HTMLElement>(".pasos")) {
        const li = [...l.children] as HTMLElement[], n = li.length, mando = document.createElement("div"), boton = (t: string, clase: string, hace: () => void) => { const b = document.createElement("button"); b.type = "button"; b.className = clase; b.textContent = t; b.addEventListener("click", hace); return b; };
        let va = 0;
        const ancho = () => l.clientWidth || 1, a = (i: number) => l.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * ancho() });
        const tramos = document.createElement("div"), voz = document.createElement("p"), atras = boton("Anterior", "boton", () => a(va - 1)), sigue = boton("Siguiente", "boton lleno", () => a(va + 1));
        tramos.className = "tramos"; voz.className = "voz"; voz.setAttribute("role", "status"); mando.className = "mando"; mando.setAttribute("role", "group"); mando.setAttribute("aria-label", "Pasos");
        tramos.append(...li.map((_, i) => { const b = boton("", "", () => a(i)); b.setAttribute("aria-label", `Paso ${i + 1} de ${n}`); return b; }));
        const pinta = (i: number, dice = true) => {
            va = i; [...tramos.children].forEach((b, j) => (j === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
            // Apagados pero con foco: quien va con teclado no lo pierde al llegar a un extremo.
            atras.setAttribute("aria-disabled", String(i === 0)); sigue.setAttribute("aria-disabled", String(i === n - 1)); if (dice) voz.textContent = `Paso ${i + 1} de ${n}`;
        };
        const lista = boton("Ver todos los pasos juntos", "texto", () => { const si = l.classList.toggle("lista"); lista.textContent = si ? "Ver los pasos de a uno" : "Ver todos los pasos juntos"; mando.hidden = si; if (!si) { l.scrollLeft = 0; pinta(0, false); } });
        l.addEventListener("scroll", () => { const i = Math.round(l.scrollLeft / ancho()); if (i !== va && i < n) pinta(i); }, { passive: true });
        // Al girar el teléfono cambia el ancho: se queda en el mismo paso.
        new ResizeObserver(() => { if (l.clientWidth && Math.abs(l.scrollLeft - va * ancho()) > 1) l.scrollTo({ left: va * ancho(), behavior: "instant" }); }).observe(l);
        addEventListener("hashchange", () => { if (l.parentElement?.id === location.hash.slice(1)) { l.scrollTo({ left: 0, behavior: "instant" }); pinta(0, false); } });
        pinta(0, false); mando.append(tramos, atras, sigue); l.after(mando, lista, voz);
    }
}
