"use client";

import { Accion, Estado, LadoCabecera, MesaDos } from "@/components/tools/mesa/MesaDos";
import { dondeSeProcesa } from "@/components/tools/ToolPageHeader";
import { useCopiarHerramienta } from "@/components/tools/chile/comunes";
import { useToolTracking } from "@/hooks/useDebounce";
import { descargarTexto, nombreArchivo } from "@/lib/tools/descargar";
import { dejarTexto } from "@/lib/tools/word/borrador";
import { cuantas, PedirClave } from "./abrir";
import { useLeerArchivos } from "./useLeerArchivos";
import { ZonaArchivos } from "./ZonaArchivos";

const SLUG = "imagen-a-texto";

export function ImagenTexto() {
    const { trackImmediate } = useToolTracking(SLUG, { trackViewOnMount: false }), { copiado, copiar } = useCopiarHerramienta(SLUG);
    const { leer, vista, texto, setTexto, avance, dicho, espera } = useLeerArchivos((type) => trackImmediate("process", { type }));

    const ejemplo = async () => {
        const c = Object.assign(document.createElement("canvas"), { width: 1100, height: 620 }), g = c.getContext("2d")!;
        g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 1100, 620); g.fillStyle = "#1c2433"; g.font = "700 46px Archivo, Arial"; g.fillText("Panadería La Esquina", 70, 110);
        g.font = "34px Archivo, Arial"; ["Marraqueta, 1 kilo   $2.190", "Hallulla, media docena   $1.450", "Pan de Pascua   $6.990", "", "Abrimos de lunes a sábado, de 7:30 a 20:00.", "¡Mañana también hay empanadas!"].forEach((l, i) => g.fillText(l, 70, 200 + i * 62));
        const b = await new Promise<Blob>((si) => c.toBlob((x) => si(x!), "image/png"));
        await leer([{ archivo: new File([b], "letrero-de-ejemplo.png", { type: "image/png" }), clase: "imagen" }]);
    };
    const bajar = () => descargarTexto(texto, `${nombreArchivo(vista?.nombre ?? "texto", "texto")}.txt`);
    const palabras = texto.trim() ? texto.trim().split(/\s+/).length : 0;

    const entrada = (
        <>
            <LadoCabecera titulo={vista ? vista.nombre : "Tu imagen o PDF"} />
            {vista ? <img className="do-foto" src={vista.url} alt="Lo que se está leyendo" /> : null}
            {espera ? <PedirClave espera={espera} /> : <ZonaArchivos clases={["imagen", "pdf"]} varios chica={!!vista} titulo={vista ? "Leer otra" : "Elegir una imagen o un PDF"} alRecibir={(r) => void leer(r)} />}
            {vista || avance ? null : <><p className="cl-nota">También puedes pegar una captura con Ctrl V.</p><div className="md-fila-acciones"><Accion onClick={() => void ejemplo()}>Probar con un ejemplo</Accion></div></>}
        </>
    );
    const resultado = (
        <>
            <LadoCabecera titulo="El texto"><Accion disabled={!texto} onClick={() => void copiar(texto, "texto")}>{copiado === "texto" ? "Copiado" : "Copiar"}</Accion><Accion disabled={!texto} onClick={bajar}>Bajar .txt</Accion><Accion disabled={!texto} onClick={() => void dejarTexto({ nombre: nombreArchivo(vista?.nombre ?? "texto", "texto"), texto }).catch(bajar)}>Seguir en Word</Accion></LadoCabecera>
            <textarea className="md-texto do-leido" aria-label="Texto leído; lo puedes corregir" value={texto} spellCheck lang="es" placeholder="Aquí aparece el texto, listo para corregir y copiar." onChange={(e) => setTexto(e.target.value)} />
            {avance ? <progress className="do-avance" value={avance.v || undefined} max={1} aria-label={avance.que} /> : null}
            <p className={`cl-estado ${dicho.mal ? "cl-mal" : ""}`} role="status">{avance ? avance.que : dicho.texto}</p>
            <Estado partes={[palabras ? cuantas(palabras, "palabra", "palabras") : null, dondeSeProcesa(SLUG)]} />
        </>
    );
    return <MesaDos etiqueta="Imagen a texto" entrada={entrada} resultado={resultado} />;
}
