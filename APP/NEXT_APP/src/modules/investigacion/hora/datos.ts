/** Lo generó scripts/estudio-hora/armar.mjs con las respuestas de cada sistema: no se edita a mano. */
export interface Sistema { quien: string; /** Cuál de las dos 23:30 elige si no se le dice. */ elige: 1 | 2; /** Minutos reales al sumarle una hora. */ suma: number | null; /** Lo que hace con las 00:30 que no existen. */ hueco: "01:30" | "23:30" | "error" | "salta"; otra?: number }
export const SISTEMAS: Sistema[] = [
    {"quien":"JavaScript, Date","elige":1,"suma":120,"hueco":"01:30"},
    {"quien":"JavaScript, Temporal","elige":1,"suma":60,"hueco":"01:30"},
    {"quien":"Luxon","elige":1,"suma":60,"hueco":"01:30"},
    {"quien":"Day.js","elige":1,"suma":60,"hueco":"01:30"},
    {"quien":"date-fns-tz","elige":1,"suma":60,"hueco":"23:30"},
    {"quien":"Python, zoneinfo","elige":1,"suma":120,"hueco":"01:30"},
    {"quien":"PHP","elige":1,"suma":120,"hueco":"01:30","otra":60},
    {"quien":"Java, java.time","elige":1,"suma":60,"hueco":"01:30"},
    {"quien":"Go","elige":1,"suma":60,"hueco":"23:30"},
    {"quien":"Ruby, Time","elige":2,"suma":60,"hueco":"01:30"},
    {"quien":"GNU date","elige":1,"suma":60,"hueco":"error"},
    {"quien":"systemd, temporizador","elige":1,"suma":null,"hueco":"salta"},
    {"quien":"PostgreSQL","elige":2,"suma":60,"hueco":"01:30"},
    {"quien":"MariaDB","elige":1,"suma":120,"hueco":"error"},
];
