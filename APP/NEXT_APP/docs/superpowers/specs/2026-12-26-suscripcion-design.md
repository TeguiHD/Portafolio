# Suscripción con Mercado Pago

**Para qué.** Que devnico.cl pueda cobrar una mensualidad por algo que hoy solo tiene el panel: que la IA lea tu CV frente a un aviso y proponga cambios sin inventar. Lo gratis sigue gratis: comparar el CV no cambia.

**Decidido por el dueño.** Suscripción ahora, con la pasarela que cobre menos, y con cuidado por la seguridad.

**Pasarela.** Mercado Pago Suscripciones: 2,89 % + IVA con pago a 10 días, cobra solo cada mes y acepta personas naturales. Se descartaron Transbank Oneclick (más barata con débito, pero pide validación y programar cada cobro), Flow (el cobro automático es solo para empresas), Stripe (no opera en Chile) y Khipu (más barato, pero cada mes hay que pagar a mano).

**Cómo funciona.**
- Una cuenta es una clave de 20 letras que se muestra una vez. Sin correo, nombre ni contraseña: el sitio guarda solo la huella de la clave. Quien la pierde muestra su comprobante y el dueño le da otra desde el panel.
- El pago ocurre en la página de Mercado Pago. Aquí nunca se escribe una tarjeta. El correo se le pasa a Mercado Pago y no se guarda.
- Nada se activa por lo que diga el navegador ni el aviso: el aviso trae firma (HMAC) y solo hace que el sitio pregunte a la API. Vale lo que responde la API, y tiene que calzar la referencia, el monto y la moneda.
- Un pago aprobado da un mes. Si el cobro siguiente se atrasa, hay tres días de gracia.
- Cancelar es un botón y se conserva lo pagado. En los primeros 10 días, otro botón devuelve el pago.
- El CV y el aviso no se guardan. A la IA no van el nombre, el correo, el teléfono ni el RUT.

**Partes.** `src/lib/plan/` (reglas puras, Mercado Pago, cuentas, suscripciones, ajustes), `/plan`, `/plan/cuenta`, `/plan/condiciones`, `/api/plan/*`, `/admin/plan`. Tablas propias, sin relación con las cuentas del panel.

**Estados.** Apagado (todo responde 404), de prueba (solo lo ve el superadministrador) y abierto. Abrir exige las dos claves, y los datos de quien vende, que la ley pide mostrar y no van en el repositorio.

**Fuera.** Planes anuales, cupones, boletas automáticas, avisos por correo.
