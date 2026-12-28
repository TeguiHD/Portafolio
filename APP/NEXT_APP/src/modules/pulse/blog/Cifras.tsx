import { getPulseFinanceCached } from "@/modules/pulse/lib/finance-service";
import { Mercado } from "@/modules/pulse/blog/Mercado";

interface Dato { nombre: string; valor: string }

/** La línea de datos del día: lo que el blog ya publica (UF, dólar observado, UTM, Bitcoin y Ethereum). */
async function cargar(): Promise<Dato[]> {
    try {
        const { valor: items } = await getPulseFinanceCached();
        const pesos = (v: number, dec: number) => "$" + v.toLocaleString("es-CL", { minimumFractionDigits: dec, maximumFractionDigits: dec });
        const de = (nombre: string) => items.find((i) => i.name === nombre);
        const uf = de("Unidad de Fomento"), dolar = de("Dólar observado"), btc = de("Bitcoin"), utm = de("Unidad Tributaria Mensual"), eth = de("Ethereum");
        return [uf && { nombre: "UF", valor: pesos(uf.price, 2) }, dolar && { nombre: "Dólar", valor: pesos(dolar.price, 2) }, utm && { nombre: "UTM", valor: pesos(utm.price, 0) }, btc && { nombre: "Bitcoin", valor: "US" + pesos(btc.price, 0) }, eth && { nombre: "Ethereum", valor: "US" + pesos(eth.price, 0) }].filter((x): x is Dato => !!x);
    } catch {
        return [];
    }
}

export async function Cifras() {
    const datos = await cargar();
    return <div className="bg-ahora" data-sube="">{datos.map((d) => <span key={d.nombre}>{d.nombre}<b>{d.valor}</b></span>)}<Mercado /></div>;
}
