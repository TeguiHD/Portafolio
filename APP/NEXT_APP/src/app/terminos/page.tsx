import { EnlaceCorreo } from "@/components/ui/EnlaceCorreo";
import { RUTAS_IA } from "@/lib/ia";
import { PaginaLegal } from "@/modules/legal/PaginaLegal";

export const metadata = {
    title: { absolute: "Términos y Condiciones | Nicoholas Lopetegui" },
    description: "Condiciones de uso de devnico.cl y sus herramientas gratuitas: cómo usarlas, la verificación de sus resultados y los límites de responsabilidad.",
    alternates: { canonical: "/terminos" },
};

export default function TermsPage() {
    return (
        <PaginaLegal titulo="Términos de uso" actualizado="30 de diciembre de 2026" secciones={[
            { id: "aceptacion", titulo: "Aceptación de los términos", contenido: (
                <p>Al acceder y utilizar este sitio web y sus herramientas (como el generador de QR o el de contraseñas), aceptas cumplir con estos términos y condiciones. Si no estás de acuerdo, no uses el sitio.</p>
            ) },
            { id: "uso", titulo: "Uso de las herramientas", contenido: (<>
                <p><strong>Licencia de uso:</strong> se concede permiso para utilizar las herramientas proporcionadas en este sitio web para fines personales o comerciales, de forma gratuita y sin atribución obligatoria (aunque se agradece).</p>
                <p><strong>Restricciones:</strong></p>
                <ul>
                    <li>No debes utilizar las herramientas para actividades ilegales o maliciosas (por ejemplo, generar códigos QR para phishing).</li>
                    <li>Está prohibido el uso de bots o scrapers automatizados que sobrecarguen el sitio.</li>
                </ul>
            </>) },
            { id: "fotos", titulo: "Herramientas para investigar", contenido: (<>
                <p><a href="/herramientas/ubicar-foto">¿Dónde es esta foto?</a>, <a href="/herramientas/pistas-grabacion">Pistas de una grabación</a> y <a href="/herramientas/quien-me-contacta">¿Quién me contacta?</a> sirven para comprobar lo que se dice de una imagen, un sonido o un contacto. No puedes usarlas para encontrar, seguir, amenazar ni exponer a una persona.</p>
                <p>Lo que entregan es una estimación y puede estar equivocada: no la presentes como prueba. Quien las usa responde por lo que hace con ellas.</p>
            </>) },
            { id: "subtitula", titulo: "Límites de los subtítulos en vivo", contenido: (<>
                <p><a href="/ia/subtitula">Subtitula</a> usa un modelo derivado de Asr4All, que modifiqué. Su licencia exige que quien lo use acepte estos límites. Al pulsar «Escuchar», «El sonido de una pestaña» o «Probar con una fábula», los aceptas. No puedes usar el modelo ni lo que escribe para, ni ayudar a otros a:</p>
                <ul>
                    <li><strong>Vigilar:</strong> grabar, interceptar, transcribir o analizar en masa lo que habla la gente, escuchar de forma permanente un espacio público, oír a escondidas una conversación en la que no participas, o juntar voces para identificar o seguir personas.</li>
                    <li><strong>Perfilar o discriminar:</strong> deducir por la voz el origen, la situación migratoria, la raza, la religión, las ideas políticas, la actividad sindical, la orientación sexual, la identidad de género, una discapacidad o el estado de salud de alguien, ni guardar o usar esa deducción.</li>
                    <li><strong>Hacer inteligencia:</strong> recoger o traducir comunicaciones para un servicio o un programa de inteligencia.</li>
                    <li><strong>Vigilar a personas privadas de libertad:</strong> en cárceles, centros de detención migratoria, calabozos u otros encierros.</li>
                    <li><strong>Perseguir:</strong> identificar, vigilar, intimidar o castigar a periodistas, fuentes, denunciantes, defensores de derechos humanos, activistas, manifestantes, opositores o sindicalistas, ni estorbar reuniones, cultos o actividades políticas legítimas.</li>
                    <li><strong>Dar un rodeo:</strong> usar a un intermediario o cambiarle el nombre a lo que se hace para esquivar estos límites.</li>
                </ul>
                <p>Sí puedes subtitular para entender mejor, transcribir una conversación en la que participas o que te autorizaron, y transcribir medios publicados. Esto es un resumen en español: manda la <a href={RUTAS_IA.licenciaSubtitula} hrefLang="en">licencia original en inglés</a>.</p>
            </>) },
            { id: "responsabilidad", titulo: "Exención de responsabilidad", contenido: (<>
                <p>Todas las herramientas y contenidos se proporcionan <strong>«tal cual»</strong> y <strong>«según disponibilidad»</strong>, sin garantías de ningún tipo, explícitas o implícitas.</p>
                <p><strong>Importante:</strong> Nicoholas Lopetegui no será responsable por ningún daño directo, indirecto, incidental o consecuente que resulte del uso o la imposibilidad de uso de las herramientas. Esto incluye, pero no se limita a: pérdida de datos (por ejemplo, contraseñas no guardadas), errores en conversiones de unidades o fallos en la lectura de códigos QR generados.</p>
                <p>Es tu responsabilidad verificar la exactitud de los resultados generados por estas herramientas antes de utilizarlos en entornos críticos o de producción.</p>
            </>) },
            { id: "propiedad", titulo: "Propiedad intelectual", contenido: (
                <p>El código está <a href="https://github.com/TeguiHD/Portafolio" target="_blank" rel="noopener">en GitHub</a> con licencia MIT: puedes leerlo, copiarlo y usarlo. Los textos, las imágenes y el diseño son de <strong>Nicoholas Lopetegui</strong>, salvo lo que se indica como ajeno. Los resultados generados por las herramientas (por ejemplo, la imagen del código QR o la cadena de la contraseña) son de tu propiedad y puedes usarlos libremente.</p>
            ) },
            { id: "modificaciones", titulo: "Modificaciones", contenido: (
                <p>Me reservo el derecho de modificar o reemplazar estos términos en cualquier momento. Los cambios sustanciales serán efectivos inmediatamente después de su publicación en esta página. Es tu responsabilidad revisar estos términos periódicamente.</p>
            ) },
        ]} cierre={<p>¿Dudas sobre estos términos? <EnlaceCorreo usuario="contacto" dominio="devnico.cl">Escríbeme</EnlaceCorreo>.</p>} />
    );
}
