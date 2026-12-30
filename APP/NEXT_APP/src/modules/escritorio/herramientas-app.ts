/**
 * Cada herramienta pública como app del modo escritorio: el mapa de su slug a la misma página que se ve en /herramientas.
 * Solo lo importa la ruta de servidor /escritorio/app/[slug]: cada página es un componente aparte y al navegador viaja
 * solo el de la herramienta abierta. Si se agrega una herramienta al catálogo, va aquí también (la prueba de la ruta lo nota).
 */
import type { ComponentType } from "react";
import Aleatorio from "@/app/herramientas/aleatorio/page";
import AmigoSecreto from "@/app/herramientas/amigo-secreto/page";
import Ascii from "@/app/herramientas/ascii/page";
import BannerAscii from "@/app/herramientas/banner-ascii/page";
import Base64 from "@/app/herramientas/base64/page";
import Binario from "@/app/herramientas/binario/page";
import BoletaHonorarios from "@/app/herramientas/boleta-honorarios/page";
import Claves from "@/app/herramientas/claves/page";
import ComprimirImagen from "@/app/herramientas/comprimir-imagen/page";
import ConvertirIco from "@/app/herramientas/convertir-ico/page";
import ConvertirImagen from "@/app/herramientas/convertir-imagen/page";
import DiasHabiles from "@/app/herramientas/dias-habiles/page";
import Dns from "@/app/herramientas/dns/page";
import Enlaces from "@/app/herramientas/enlaces/page";
import Esteganografia from "@/app/herramientas/esteganografia/page";
import EsteganografiaImagen from "@/app/herramientas/esteganografia-imagen/page";
import Favicon from "@/app/herramientas/favicon/page";
import Feriados from "@/app/herramientas/feriados/page";
import Finiquito from "@/app/herramientas/finiquito/page";
import Impuestos from "@/app/herramientas/impuestos/page";
import Json from "@/app/herramientas/json/page";
import Jwt from "@/app/herramientas/jwt/page";
import MarcaAgua from "@/app/herramientas/marca-agua/page";
import Metadatos from "@/app/herramientas/metadatos/page";
import MiCaraEnInternet from "@/app/herramientas/mi-cara-en-internet/page";
import PistasGrabacion from "@/app/herramientas/pistas-grabacion/page";
import QuienMeContacta from "@/app/herramientas/quien-me-contacta/page";
import SegundosTemblor from "@/app/herramientas/segundos-temblor/page";
import NombreDeNegocio from "@/app/herramientas/nombre-de-negocio/page";
import UbicarFoto from "@/app/herramientas/ubicar-foto/page";
import Nginx from "@/app/herramientas/nginx/page";
import PaletaColores from "@/app/herramientas/paleta-colores/page";
import Qr from "@/app/herramientas/qr/page";
import QuitarFondo from "@/app/herramientas/quitar-fondo/page";
import RecortarImagen from "@/app/herramientas/recortar-imagen/page";
import ReajusteIpc from "@/app/herramientas/reajuste-ipc/page";
import Redimensionar from "@/app/herramientas/redimensionar/page";
import Regex from "@/app/herramientas/regex/page";
import ReverseShell from "@/app/herramientas/reverse-shell/page";
import Rut from "@/app/herramientas/rut/page";
import Subredes from "@/app/herramientas/subredes/page";
import SueldoLiquido from "@/app/herramientas/sueldo-liquido/page";
import UfUtm from "@/app/herramientas/uf-utm/page";
import Unidades from "@/app/herramientas/unidades/page";
import UnirPdf from "@/app/herramientas/unir-pdf/page";
import OrganizarPdf from "@/app/herramientas/organizar-pdf/page";
import ComprimirPdf from "@/app/herramientas/comprimir-pdf/page";
import EditarWord from "@/app/herramientas/editar-word/page";
import FirmarPdf from "@/app/herramientas/firmar-pdf/page";
import ImagenesAPdf from "@/app/herramientas/imagenes-a-pdf/page";
import PdfAImagenes from "@/app/herramientas/pdf-a-imagenes/page";
import EntenderCarta from "@/app/herramientas/entender-carta/page";
import RepasarApuntes from "@/app/herramientas/repasar-apuntes/page";
import ImagenATexto from "@/app/herramientas/imagen-a-texto/page";
import GrabarPantalla from "@/app/herramientas/grabar-pantalla/page";
import CompararTextos from "@/app/herramientas/comparar-textos/page";
import CompararCv from "@/app/herramientas/comparar-cv/page";
import CreditoHipotecario from "@/app/herramientas/credito-hipotecario/page";
import HorasExtra from "@/app/herramientas/horas-extra/page";
import DividirGastos from "@/app/herramientas/dividir-gastos/page";
import CodigoBarras from "@/app/herramientas/codigo-barras/page";
import Notas from "@/app/herramientas/notas/page";
import CensurarImagen from "@/app/herramientas/censurar-imagen/page";

export const HERRAMIENTAS_APP: Record<string, ComponentType> = {
    "aleatorio": Aleatorio,
    "amigo-secreto": AmigoSecreto,
    "ascii": Ascii,
    "banner-ascii": BannerAscii,
    "base64": Base64,
    "binario": Binario,
    "boleta-honorarios": BoletaHonorarios,
    "claves": Claves,
    "comprimir-imagen": ComprimirImagen,
    "convertir-ico": ConvertirIco,
    "convertir-imagen": ConvertirImagen,
    "dias-habiles": DiasHabiles,
    "dns": Dns,
    "enlaces": Enlaces,
    "esteganografia": Esteganografia,
    "esteganografia-imagen": EsteganografiaImagen,
    "favicon": Favicon,
    "feriados": Feriados,
    "finiquito": Finiquito,
    "impuestos": Impuestos,
    "json": Json,
    "jwt": Jwt,
    "marca-agua": MarcaAgua,
    "metadatos": Metadatos,
    "ubicar-foto": UbicarFoto,
    "pistas-grabacion": PistasGrabacion,
    "quien-me-contacta": QuienMeContacta,
    "mi-cara-en-internet": MiCaraEnInternet,
    "segundos-temblor": SegundosTemblor,
    "nombre-de-negocio": NombreDeNegocio,
    "nginx": Nginx,
    "paleta-colores": PaletaColores,
    "qr": Qr,
    "quitar-fondo": QuitarFondo,
    "recortar-imagen": RecortarImagen,
    "reajuste-ipc": ReajusteIpc,
    "redimensionar": Redimensionar,
    "regex": Regex,
    "reverse-shell": ReverseShell,
    "rut": Rut,
    "subredes": Subredes,
    "sueldo-liquido": SueldoLiquido,
    "uf-utm": UfUtm,
    "unidades": Unidades,
    "unir-pdf": UnirPdf,
    "organizar-pdf": OrganizarPdf,
    "comprimir-pdf": ComprimirPdf,
    "editar-word": EditarWord,
    "firmar-pdf": FirmarPdf,
    "imagenes-a-pdf": ImagenesAPdf,
    "pdf-a-imagenes": PdfAImagenes,
    "entender-carta": EntenderCarta,
    "repasar-apuntes": RepasarApuntes,
    "imagen-a-texto": ImagenATexto,
    "grabar-pantalla": GrabarPantalla,
    "comparar-textos": CompararTextos,
    "comparar-cv": CompararCv,
    "credito-hipotecario": CreditoHipotecario,
    "horas-extra": HorasExtra,
    "dividir-gastos": DividirGastos,
    "codigo-barras": CodigoBarras,
    "notas": Notas,
    "censurar-imagen": CensurarImagen,
};
