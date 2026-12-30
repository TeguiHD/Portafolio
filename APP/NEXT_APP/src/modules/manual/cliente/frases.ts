/** Al tocar una frase se ve en grande, para mostrarla; y si el equipo tiene una voz de ese idioma, la dice. */
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, grande = $<HTMLDialogElement>("grande"), dicha = $("dicha"), oir = $<HTMLButtonElement>("oir");
const habla = "speechSynthesis" in window ? speechSynthesis : null, voz = (l: string) => habla?.getVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === l).sort((a, b) => Number(b.localService) - Number(a.localService))[0];
const hayVoz = () => { oir.hidden = !dicha.lang || !voz(dicha.lang); };
habla?.addEventListener?.("voiceschanged", hayVoz);

$("idiomas").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".frases button"); if (!b) return;
    const t = b.querySelector("b")!, enlace = document.createElement("a");
    dicha.textContent = t.textContent; dicha.lang = t.lang; dicha.dir = t.dir; $("original").textContent = b.querySelector("span")!.textContent;
    enlace.href = `https://tatoeba.org/es/sentences/show/${b.dataset.id}`; enlace.textContent = "Tatoeba"; $("autor").replaceChildren(`Traducción de ${b.dataset.a}, en `, enlace, ".");
    hayVoz(); grande.showModal();
});
$("cerrar").addEventListener("click", () => grande.close());
// Safari no cierra al tocar afuera: ahí se hace a mano.
if (!("closedBy" in HTMLDialogElement.prototype)) grande.addEventListener("click", (e) => { if (e.target === grande) grande.close(); });
grande.addEventListener("close", () => habla?.cancel());
oir.addEventListener("click", () => { const v = voz(dicha.lang); if (!habla || !v) return; habla.cancel(); const d = new SpeechSynthesisUtterance(dicha.textContent!); d.voice = v; d.lang = v.lang; d.rate = 0.9; habla.speak(d); });

/** El idioma que se abrió la última vez vuelve abierto: en un apuro no se busca dos veces. */
const abierto = "idioma-frases";
for (const d of document.querySelectorAll<HTMLDetailsElement>("#idiomas details")) d.addEventListener("toggle", () => { if (d.open) try { localStorage.setItem(abierto, d.id); } catch { /* sin permiso para guardar, se elige de nuevo */ } });
try { const d = document.getElementById(location.hash.slice(1) || (localStorage.getItem(abierto) ?? "")); if (d instanceof HTMLDetailsElement && d.closest("#idiomas")) d.open = true; } catch { /* igual */ }
