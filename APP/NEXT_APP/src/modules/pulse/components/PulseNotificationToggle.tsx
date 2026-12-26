"use client";

/**
 * Avisos del blog, en una campana al lado del tiempo: apagada, activa o bloqueada. Abre un diálogo donde cada quien elige
 * los temas y cada cuánto, prueba cómo llega uno, o los apaga. Nada se activa sin pasar por ahí.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, LoaderCircle, X } from "lucide-react";
import { AvisoError, hayAvisos, pedirAviso, soltarBlog, suscribir, suscripcionActual } from "@/lib/push-navegador";
import { HORA_RESUMEN, MAX_POR_DIA, NOCHE, POR_DEFECTO, TEMAS_AVISO, ZONA, type PreferenciasAviso, type TemaAviso } from "@/modules/pulse/lib/avisos";

type Tarea = "guardar" | "probar" | "apagar";
const zonaDeAqui = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ZONA; } catch { return ZONA; } };

export function PulseNotificationToggle() {
  const [puede, setPuede] = useState(false);
  const [leido, setLeido] = useState(false);
  const [permiso, setPermiso] = useState<NotificationPermission>("default");
  const [activo, setActivo] = useState(false);
  const [prefs, setPrefs] = useState<PreferenciasAviso>(POR_DEFECTO);
  const [tarea, setTarea] = useState<Tarea | null>(null);
  const [nota, setNota] = useState<{ texto: string; mal?: boolean } | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  const abrir = useCallback(() => { setNota(null); if (!dialogo.current?.open) dialogo.current?.showModal(); }, []);

  useEffect(() => {
    if (!hayAvisos()) return;
    setPuede(true);
    setPermiso(Notification.permission);
    let vivo = true, soltar: (() => void) | undefined;
    /**
     * El permiso puede cambiar desde el propio navegador —el candado de la barra de direcciones— y eso no dispara ningún
     * evento en la página. `permissions.query` sí avisa, así que la campana se entera sin recargar.
     */
    navigator.permissions?.query({ name: "notifications" as PermissionName }).then((estado) => {
      if (!vivo) return;
      const mirar = () => setPermiso(Notification.permission);
      estado.addEventListener("change", mirar);
      soltar = () => estado.removeEventListener("change", mirar);
    }).catch(() => undefined);
    // Las preferencias viven en el servidor: también dicen si estos avisos están activos (el panel comparte la suscripción).
    suscripcionActual().then(async (s) => {
      if (!s) return;
      const d = await pedirAviso<{ prefs: PreferenciasAviso | null }>("estado", { endpoint: s.endpoint });
      if (vivo && d.prefs) { setPrefs(d.prefs); setActivo(true); }
    }).catch(() => undefined).finally(() => { if (vivo) setLeido(true); });
    return () => { vivo = false; soltar?.(); };
  }, []);

  // «Ajustar avisos», desde una notificación, llega con ?avisos=1: se abre el diálogo, ya con lo guardado, y la dirección queda limpia.
  useEffect(() => {
    if (!leido) return;
    const url = new URL(location.href);
    if (!url.searchParams.has("avisos")) return;
    url.searchParams.delete("avisos");
    history.replaceState(history.state, "", url);
    abrir();
  }, [leido, abrir]);

  // Cerrar tocando fuera: nativo con closedby="any"; donde no existe, se mira el punto.
  useEffect(() => {
    const d = dialogo.current;
    if (!puede || !d || "closedBy" in HTMLDialogElement.prototype) return;
    const fuera = (e: MouseEvent) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    };
    d.addEventListener("click", fuera);
    return () => d.removeEventListener("click", fuera);
  }, [puede]);

  const hacer = async (que: Tarea, trabajo: () => Promise<string>) => {
    setTarea(que); setNota(null);
    try { setNota({ texto: await trabajo() }); }
    catch (e) { setNota({ texto: e instanceof AvisoError ? e.message : "No se pudo completar. Inténtalo de nuevo en un rato.", mal: true }); }
    finally { setPermiso(Notification.permission); setTarea(null); }
  };
  const guardar = () => hacer("guardar", async () => {
    if (!prefs.temas.length) throw new AvisoError("Elige al menos un tema.");
    const yaEstaba = await suscripcionActual(), s = await suscribir();
    try {
      const d = await pedirAviso<{ prefs: PreferenciasAviso }>("subscribe", { subscription: s.toJSON(), prefs: { ...prefs, zona: zonaDeAqui() } });
      setPrefs(d.prefs);
    } catch (e) {
      // Si el servidor no la guarda, el navegador no puede quedar suscrito: la campana diría «activa» y no llegaría nada.
      if (!yaEstaba) await s.unsubscribe().catch(() => undefined);
      throw e;
    }
    setActivo(true);
    return activo ? "Cambios guardados." : "Listo, avisos activos. Prueba uno para ver cómo llega.";
  });
  const probar = () => hacer("probar", async () => {
    const s = await suscripcionActual();
    if (!s) { setActivo(false); throw new AvisoError("Este navegador ya no tiene los avisos activos. Actívalos de nuevo."); }
    await pedirAviso("probar", { endpoint: s.endpoint });
    return "Enviado. Debería aparecer en unos segundos.";
  });
  const apagar = () => hacer("apagar", async () => {
    const s = await suscripcionActual();
    if (s) {
      // Primero en el navegador: quitar los avisos no puede depender de que el servidor responda. Si no se entera, el
      // servicio de avisos le contesta «ya no existe» en el próximo envío y la suscripción se borra sola.
      await soltarBlog(s);
      await pedirAviso("unsubscribe", { endpoint: s.endpoint }).catch(() => undefined);
    }
    setActivo(false);
    return "Avisos apagados en este navegador.";
  });

  // Reserva su lugar: si apareciera de golpe, empujaría toda la página en el teléfono.
  if (!puede) return <div className="pulso-campana-caja pulso-campana-hueco" aria-hidden="true" />;
  const bloqueado = permiso === "denied", ocupado = tarea !== null;
  const rotulo = bloqueado ? "Avisos bloqueados en el navegador" : activo ? "Avisos activos: ajustar o apagar" : "Avisarme de novedades";
  const alternar = (t: TemaAviso) => setPrefs((p) => ({ ...p, temas: p.temas.includes(t) ? p.temas.filter((x) => x !== t) : [...p.temas, t] }));
  const gira = <LoaderCircle aria-hidden="true" width={15} height={15} className="pulso-campana-gira" />;

  return (
    <div className="pulso-campana-caja">
      <button type="button" className="pulso-campana" data-estado={bloqueado ? "bloqueada" : activo ? "activa" : "apagada"} aria-label={rotulo} aria-haspopup="dialog" title={rotulo} onClick={abrir}>
        {bloqueado ? <BellOff aria-hidden="true" width={17} height={17} /> : <Bell aria-hidden="true" width={17} height={17} />}
      </button>

      <dialog ref={dialogo} className="avi" aria-labelledby="avi-titulo" {...{ closedby: "any" }}>
        <header>
          <h2 id="avi-titulo">{bloqueado ? "Los avisos están bloqueados" : activo ? "Tus avisos" : "¿De qué te aviso?"}</h2>
          <button type="button" className="bp-ficha-cerrar" aria-label="Cerrar" onClick={() => dialogo.current?.close()}><X aria-hidden="true" width={17} height={17} /></button>
        </header>

        {bloqueado ? (
          <>
            <p>Este navegador tiene bloqueadas las notificaciones del sitio, y la página no puede volver a pedir permiso. Se cambia así:</p>
            <ol>
              <li>Pulsa el candado o el ícono de ajustes a la izquierda de la dirección.</li>
              <li>Busca «Notificaciones» y elige «Permitir».</li>
              <li>Vuelve aquí: la campana se entera sola.</li>
            </ol>
            <div className="avi-pie"><button type="button" className="boton linea" onClick={() => { setPermiso(Notification.permission); if (Notification.permission === "denied") setNota({ texto: "Sigue bloqueado en el navegador.", mal: true }); }}>Volver a comprobar</button></div>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
            <fieldset disabled={ocupado}>
              <legend>Temas</legend>
              {TEMAS_AVISO.map((t) => (
                <label key={t.id}><input type="checkbox" checked={prefs.temas.includes(t.id)} onChange={() => alternar(t.id)} /><span>{t.nombre}<small>{t.que}</small></span></label>
              ))}
            </fieldset>
            <fieldset disabled={ocupado}>
              <legend>Cada cuánto</legend>
              <label><input type="radio" name="ritmo" checked={prefs.ritmo === "importante"} onChange={() => setPrefs((p) => ({ ...p, ritmo: "importante" }))} /><span>Solo lo importante<small>Cuando pasa, con un máximo de {MAX_POR_DIA} al día</small></span></label>
              <label><input type="radio" name="ritmo" checked={prefs.ritmo === "diario"} onChange={() => setPrefs((p) => ({ ...p, ritmo: "diario" }))} /><span>Un resumen al día<small>A las {HORA_RESUMEN} de la mañana, con tres titulares</small></span></label>
            </fieldset>
            <p className="avi-letra">Entre las {NOCHE.desde} y las {NOCHE.hasta} no llega nada. No pido nombre ni correo: solo se guarda la dirección de avisos de este navegador.</p>
            <div className="avi-pie">
              <button type="submit" className="boton lleno" disabled={ocupado}>{tarea === "guardar" ? gira : null}{activo ? "Guardar" : "Activar avisos"}</button>
              {activo ? <button type="button" className="boton linea" disabled={ocupado} onClick={() => void probar()}>{tarea === "probar" ? gira : null}Probar uno</button> : null}
              {activo ? <button type="button" className="avi-apagar" disabled={ocupado} onClick={() => void apagar()}>{tarea === "apagar" ? gira : null}Apagar</button> : null}
            </div>
          </form>
        )}
        <p className="avi-nota" role="status" data-mal={nota?.mal ? "" : undefined}>{nota?.texto}</p>
      </dialog>
    </div>
  );
}
