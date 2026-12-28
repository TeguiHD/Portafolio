import { masDias } from "@/lib/chile/feriados";
import { fechaLarga } from "@/lib/chile/indicadores";

const sinDia = (f: string) => fechaLarga(f).replace(/^\S+ /, "");
/** Una carta inventada, con lo que suelen traer: un cobro, un plazo en días hábiles, una consecuencia y un reclamo posible. Las fechas parten de hoy, para que el ejemplo nunca salga vencido. */
export const cartaDeEjemplo = (hoy: string) => ({ llego: masDias(hoy, -12), texto: `CARTA DE EJEMPLO (inventada)

Los Aromos, ${sinDia(masDias(hoy, -14))}

Señora
Vecina de Pasaje Los Lirios 123
Presente

De nuestra consideración:

Junto con saludar, le informamos que la patente comercial de su local registra una deuda de $184.300, que incluye una multa de 0,5 UTM y los intereses devengados a la fecha.

Le solicitamos regularizar el pago dentro del plazo de diez días hábiles, contados desde la recepción de esta carta. Puede hacerlo en la caja municipal o pedir un convenio de pago de hasta 6 cuotas.

De no pagar en ese plazo, los antecedentes se enviarán al Juzgado de Policía Local para su cobro, con las costas que correspondan.

Si no está de acuerdo, puede presentar sus descargos por escrito hasta el ${sinDia(masDias(hoy, 18))}. La Municipalidad tendrá un plazo de 30 días hábiles para responder.

Consultas: patentes@losaromos.ejemplo

Departamento de Rentas` });
