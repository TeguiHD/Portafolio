/**
 * Diccionario de lo que piden las ofertas: nombre, formas de escribirlo, lo que se le parece (vale como avance parcial),
 * horas para trabajar con ello viniendo de algo cercano, y la guía oficial para partir.
 *
 * Las horas son una estimación propia para ordenar prioridades (no un dato de estudio): se dicen como «cerca de».
 */
export type Grupo = "lenguaje" | "front" | "back" | "datos" | "nube" | "ia" | "seguridad" | "movil" | "calidad" | "diseno" | "gestion" | "oficina" | "industria" | "marketing";

export interface Habilidad {
    id: string;
    nombre: string;
    grupo: Grupo;
    /** Otras formas de escribirlo, sin mayúsculas ni acentos. */
    alias?: string[];
    /** Formas que solo valen con esas mayúsculas exactas («Go», «R», «REST»): en minúscula son palabras comunes. */
    exacto?: string[];
    /** Conocer una de estas ayuda a cubrirla (se cuenta como la mitad). */
    cerca?: string[];
    horas: number;
    guia?: string;
}

const h = (id: string, nombre: string, grupo: Grupo, horas: number, guia?: string, mas: Partial<Habilidad> = {}): Habilidad => ({ id, nombre, grupo, horas, guia, ...mas });

export const HABILIDADES: Habilidad[] = [
    // Lenguajes
    h("javascript", "JavaScript", "lenguaje", 60, "https://developer.mozilla.org/es/docs/Web/JavaScript/Guide", { alias: ["js", "ecmascript", "es6"], cerca: ["typescript"] }),
    h("typescript", "TypeScript", "lenguaje", 25, "https://www.typescriptlang.org/docs/handbook/intro.html", { cerca: ["javascript"] }),
    h("python", "Python", "lenguaje", 50, "https://docs.python.org/es/3/tutorial/", { alias: ["python3"] }),
    h("java", "Java", "lenguaje", 90, "https://dev.java/learn/", { cerca: ["kotlin", "csharp"] }),
    h("csharp", "C#", "lenguaje", 80, "https://learn.microsoft.com/es-es/dotnet/csharp/", { alias: ["c sharp"], cerca: ["java", "dotnet"] }),
    h("go", "Go", "lenguaje", 50, "https://go.dev/tour/", { alias: ["golang"], exacto: ["Go"] }),
    h("rust", "Rust", "lenguaje", 100, "https://doc.rust-lang.org/book/"),
    h("php", "PHP", "lenguaje", 40, "https://www.php.net/manual/es/"),
    h("ruby", "Ruby", "lenguaje", 45, "https://www.ruby-lang.org/es/documentation/quickstart/", { alias: ["ruby on rails", "rails"] }),
    h("kotlin", "Kotlin", "lenguaje", 50, "https://kotlinlang.org/docs/getting-started.html", { cerca: ["java"] }),
    h("swift", "Swift", "lenguaje", 60, "https://docs.swift.org/swift-book/", { exacto: ["Swift"] }),
    h("cpp", "C++", "lenguaje", 100, "https://learn.microsoft.com/es-es/cpp/", { alias: ["c/c++"] }),
    h("bash", "Bash", "lenguaje", 15, "https://www.gnu.org/software/bash/manual/", { alias: ["shell script", "shell scripting", "scripting en linux"], cerca: ["linux"] }),
    h("r", "R", "lenguaje", 45, "https://cran.r-project.org/manuals.html", { alias: ["rstudio"], exacto: ["R"], cerca: ["python"] }),
    // Interfaz
    h("react", "React", "front", 45, "https://es.react.dev/learn", { alias: ["react.js", "reactjs"], cerca: ["vue", "angular", "svelte", "nextjs"] }),
    h("nextjs", "Next.js", "front", 25, "https://nextjs.org/docs", { alias: ["next js", "nextjs"], cerca: ["react"] }),
    h("vue", "Vue", "front", 30, "https://es.vuejs.org/guide/introduction.html", { alias: ["vue.js", "vuejs", "nuxt", "nuxt.js"], cerca: ["react", "angular"] }),
    h("angular", "Angular", "front", 50, "https://angular.dev/tutorials", { alias: ["angularjs"], cerca: ["react", "vue"] }),
    h("svelte", "Svelte", "front", 25, "https://svelte.dev/tutorial", { alias: ["sveltekit"], cerca: ["react", "vue"] }),
    h("html", "HTML", "front", 15, "https://developer.mozilla.org/es/docs/Web/HTML", { alias: ["html5"] }),
    h("css", "CSS", "front", 30, "https://web.dev/learn/css", { alias: ["css3", "sass", "scss"], cerca: ["tailwind"] }),
    h("tailwind", "Tailwind CSS", "front", 10, "https://tailwindcss.com/docs", { alias: ["tailwindcss"], cerca: ["css"] }),
    h("redux", "Manejo de estado (Redux, Zustand)", "front", 12, "https://redux.js.org/tutorials/essentials/part-1-overview-concepts", { alias: ["zustand", "react query", "tanstack query"], cerca: ["react"] }),
    h("webperf", "Rendimiento web", "front", 20, "https://web.dev/learn/performance", { alias: ["core web vitals", "lighthouse", "pagespeed", "web performance", "performance web"] }),
    h("accesibilidad", "Accesibilidad web", "front", 20, "https://web.dev/learn/accessibility", { alias: ["wcag", "a11y", "accessibility"] }),
    h("webgl", "3D en la web", "front", 50, "https://threejs.org/manual/", { alias: ["webgl", "three.js", "threejs", "react three fiber", "webgpu"] }),
    // Servidor
    h("node", "Node.js", "back", 35, "https://nodejs.org/es/learn", { alias: ["node", "nodejs", "node js"], cerca: ["nextjs", "express", "nestjs"] }),
    h("express", "Express", "back", 12, "https://expressjs.com/es/", { alias: ["express.js", "expressjs", "fastify"], exacto: ["Express"], cerca: ["node", "nestjs"] }),
    h("nestjs", "NestJS", "back", 25, "https://docs.nestjs.com/", { alias: ["nest.js", "nest js"], cerca: ["node", "express", "angular"] }),
    h("django", "Django", "back", 35, "https://docs.djangoproject.com/es/", { cerca: ["python", "fastapi"] }),
    h("fastapi", "FastAPI", "back", 18, "https://fastapi.tiangolo.com/es/", { alias: ["flask"], cerca: ["python", "django"] }),
    h("spring", "Spring", "back", 60, "https://spring.io/guides", { alias: ["spring boot", "springboot"], cerca: ["java"] }),
    h("dotnet", ".NET", "back", 60, "https://learn.microsoft.com/es-es/dotnet/", { alias: ["asp.net", "dotnet", ".net core", "net core"], cerca: ["csharp"] }),
    h("laravel", "Laravel", "back", 35, "https://laravel.com/docs", { alias: ["symfony"], cerca: ["php"] }),
    h("api", "API REST", "back", 15, "https://developer.mozilla.org/es/docs/Glossary/REST", { alias: ["api rest", "apis rest", "rest api", "rest apis", "restful", "apis restful", "servicios rest"], exacto: ["REST", "APIs", "API"] }),
    h("graphql", "GraphQL", "back", 15, "https://graphql.org/learn/", { cerca: ["api"] }),
    h("microservicios", "Microservicios", "back", 40, "https://microservices.io/", { alias: ["microservices", "microservicio"] }),
    h("colas", "Colas de mensajes", "back", 25, "https://www.rabbitmq.com/tutorials", { alias: ["rabbitmq", "kafka", "sqs", "pub/sub", "message queue", "bullmq"] }),
    h("oauth", "Autenticación (OAuth, JWT)", "back", 15, "https://oauth.net/2/", { alias: ["oauth", "oauth2", "jwt", "openid", "sso", "saml"] }),
    h("websockets", "Tiempo real (WebSocket)", "back", 12, "https://developer.mozilla.org/es/docs/Web/API/WebSockets_API", { alias: ["websocket", "websockets", "socket.io"] }),
    h("wordpress", "WordPress", "back", 25, "https://developer.wordpress.org/", { alias: ["woocommerce", "elementor"], cerca: ["php"] }),
    h("shopify", "Shopify", "back", 25, "https://shopify.dev/docs", { alias: ["vtex", "vtex io", "magento"] }),
    // Datos
    h("sql", "SQL", "datos", 25, "https://www.postgresql.org/docs/current/tutorial.html", { cerca: ["postgresql", "mysql", "sqlserver", "oracle"] }),
    h("postgresql", "PostgreSQL", "datos", 25, "https://www.postgresql.org/docs/current/tutorial.html", { alias: ["postgres", "supabase"], cerca: ["mysql", "sql", "sqlserver", "oracle"] }),
    h("mysql", "MySQL", "datos", 18, "https://dev.mysql.com/doc/", { alias: ["mariadb"], cerca: ["postgresql", "sql", "sqlserver"] }),
    h("sqlserver", "SQL Server", "datos", 25, "https://learn.microsoft.com/es-es/sql/", { alias: ["mssql", "t-sql", "transact-sql"], cerca: ["postgresql", "mysql", "sql"] }),
    h("oracle", "Oracle Database", "datos", 40, "https://docs.oracle.com/en/database/", { alias: ["pl/sql", "plsql", "oracle db"], cerca: ["postgresql", "sql"] }),
    h("mongodb", "MongoDB", "datos", 18, "https://www.mongodb.com/docs/", { alias: ["mongo", "nosql", "dynamodb", "firestore"], cerca: ["postgresql"] }),
    h("redis", "Redis", "datos", 10, "https://redis.io/docs/latest/", { alias: ["memcached", "valkey"] }),
    h("elasticsearch", "Elasticsearch", "datos", 25, "https://www.elastic.co/guide/", { alias: ["elastic search", "opensearch"] }),
    h("prisma", "Prisma (ORM)", "datos", 8, "https://www.prisma.io/docs", { alias: ["prisma", "typeorm", "sequelize", "drizzle"], cerca: ["postgresql"] }),
    h("etl", "ETL y flujos de datos", "datos", 40, "https://airflow.apache.org/docs/", { alias: ["etl", "elt", "airflow", "data pipeline", "data pipelines", "dbt"], cerca: ["python", "sql"] }),
    h("spark", "Spark", "datos", 45, "https://spark.apache.org/docs/latest/", { alias: ["pyspark", "databricks"], cerca: ["python"] }),
    h("powerbi", "Power BI", "datos", 25, "https://learn.microsoft.com/es-es/power-bi/", { alias: ["power bi", "powerbi", "dax"], cerca: ["tableau", "looker"] }),
    h("tableau", "Tableau", "datos", 25, "https://help.tableau.com/current/pro/desktop/es-es/default.htm", { cerca: ["powerbi", "looker"] }),
    h("looker", "Looker Studio", "datos", 20, "https://support.google.com/looker-studio/", { alias: ["looker", "looker studio"], cerca: ["powerbi", "tableau"] }),
    h("excel", "Excel avanzado", "oficina", 20, "https://support.microsoft.com/es-es/excel", { alias: ["excel", "planillas de calculo", "google sheets"] }),
    // Nube y operación
    h("docker", "Docker", "nube", 20, "https://docs.docker.com/get-started/", { alias: ["podman", "contenedores", "containers"] }),
    h("kubernetes", "Kubernetes", "nube", 50, "https://kubernetes.io/es/docs/tutorials/", { alias: ["k8s", "eks", "gke", "aks", "openshift"], cerca: ["docker"] }),
    h("aws", "AWS", "nube", 50, "https://aws.amazon.com/es/training/", { alias: ["amazon web services", "ec2", "s3", "aws lambda"], cerca: ["gcp", "azure"] }),
    h("azure", "Azure", "nube", 50, "https://learn.microsoft.com/es-es/training/azure/", { alias: ["microsoft azure"], cerca: ["aws", "gcp"] }),
    h("gcp", "Google Cloud", "nube", 45, "https://cloud.google.com/docs?hl=es-419", { alias: ["gcp", "google cloud platform", "bigquery"], cerca: ["aws", "azure"] }),
    h("cloudflare", "Cloudflare", "nube", 12, "https://developers.cloudflare.com/", { alias: ["cloudflare workers", "cdn"] }),
    h("linux", "Linux", "nube", 30, "https://linuxjourney.com/", { alias: ["ubuntu", "debian", "red hat", "centos", "unix"] }),
    h("cicd", "Integración continua (CI/CD)", "nube", 15, "https://docs.github.com/es/actions", { alias: ["ci/cd", "cicd", "github actions", "gitlab ci", "jenkins", "integracion continua", "continuous integration", "azure devops"], cerca: ["git", "docker"] }),
    h("terraform", "Terraform", "nube", 25, "https://developer.hashicorp.com/terraform/tutorials", { alias: ["infrastructure as code", "infraestructura como codigo", "ansible", "pulumi"], cerca: ["aws", "gcp", "azure", "linux"] }),
    h("observabilidad", "Observabilidad", "nube", 20, "https://grafana.com/docs/", { alias: ["grafana", "prometheus", "datadog", "new relic", "sentry", "opentelemetry", "monitoreo"] }),
    h("redes", "Redes", "nube", 40, "https://www.cloudflare.com/es-es/learning/network-layer/what-is-a-computer-network/", { alias: ["networking", "tcp/ip", "ccna", "vpn", "firewall", "firewalls"] }),
    h("nginx", "Nginx", "nube", 8, "https://nginx.org/en/docs/beginners_guide.html", { alias: ["apache http", "reverse proxy", "balanceo de carga"], cerca: ["linux"] }),
    h("virtualizacion", "Virtualización", "nube", 25, "https://www.proxmox.com/en/", { alias: ["vmware", "proxmox", "hyper-v", "kvm"], cerca: ["linux"] }),
    h("git", "Git", "nube", 10, "https://git-scm.com/book/es/v2", { alias: ["github", "gitlab", "bitbucket", "control de versiones"] }),
    // Inteligencia artificial
    h("llm", "Modelos de lenguaje (LLM)", "ia", 25, "https://www.promptingguide.ai/es", { alias: ["llm", "llms", "gpt", "openai", "anthropic", "claude", "gemini", "ia generativa", "generative ai", "genai", "prompt engineering", "inteligencia artificial generativa"], cerca: ["ml"] }),
    h("agentes", "Agentes de IA", "ia", 25, "https://modelcontextprotocol.io/docs/getting-started/intro", { alias: ["ai agents", "agentes de ia", "agente de ia", "ia agentica", "tool calling", "function calling", "mcp", "langchain", "langgraph", "crewai", "model context protocol"], cerca: ["llm"] }),
    h("ia-programar", "Programar con asistentes de IA", "ia", 8, "https://docs.github.com/es/copilot", { alias: ["claude code", "cursor", "copilot", "github copilot", "ai coding tools", "codex", "windsurf"], cerca: ["llm"] }),
    h("rag", "RAG y bases vectoriales", "ia", 20, "https://www.pinecone.io/learn/retrieval-augmented-generation/", { alias: ["rag", "vector database", "bases vectoriales", "embeddings", "pgvector", "pinecone"], cerca: ["llm", "postgresql"] }),
    h("ml", "Machine learning", "ia", 80, "https://developers.google.com/machine-learning/crash-course?hl=es-419", { alias: ["machine learning", "aprendizaje automatico", "scikit-learn", "deep learning", "tensorflow", "pytorch"], cerca: ["python"] }),
    h("vision", "Visión por computador", "ia", 45, "https://docs.opencv.org/", { alias: ["computer vision", "vision artificial", "opencv", "yolo"], cerca: ["ml", "python"] }),
    h("n8n", "Automatización de procesos", "ia", 12, "https://docs.n8n.io/", { alias: ["n8n", "zapier", "make.com", "power automate", "rpa", "uipath"] }),
    // Seguridad
    h("ciberseguridad", "Ciberseguridad", "seguridad", 60, "https://owasp.org/www-project-top-ten/", { alias: ["cybersecurity", "seguridad informatica", "seguridad de la informacion", "owasp", "information security"] }),
    h("pentesting", "Pruebas de intrusión", "seguridad", 80, "https://portswigger.net/web-security", { alias: ["pentest", "penetration testing", "ethical hacking", "hacking etico", "burp suite"], cerca: ["ciberseguridad"] }),
    h("siem", "Monitoreo de seguridad (SIEM)", "seguridad", 40, "https://documentation.wazuh.com/", { alias: ["siem", "splunk", "wazuh", "soc analyst"], exacto: ["SOC"], cerca: ["ciberseguridad", "observabilidad"] }),
    h("iso27001", "ISO 27001", "seguridad", 30, "https://www.iso.org/es/norma/27001", { alias: ["iso 27001", "iso27001", "iso/iec 27001", "nist", "ley marco de ciberseguridad"], cerca: ["ciberseguridad"] }),
    // Móvil
    h("reactnative", "React Native", "movil", 25, "https://reactnative.dev/docs/getting-started", { alias: ["react native", "expo"], cerca: ["react", "flutter"] }),
    h("flutter", "Flutter", "movil", 45, "https://docs.flutter.dev/", { alias: ["dart"], cerca: ["reactnative"] }),
    h("android", "Android", "movil", 60, "https://developer.android.com/courses?hl=es-419", { alias: ["jetpack compose"], cerca: ["kotlin", "java"] }),
    h("ios", "iOS", "movil", 70, "https://developer.apple.com/tutorials/swiftui", { alias: ["swiftui"], cerca: ["swift"] }),
    h("pwa", "Aplicaciones web instalables", "movil", 12, "https://web.dev/learn/pwa", { alias: ["pwa", "progressive web app", "service worker"] }),
    // Calidad
    h("testing", "Pruebas automáticas", "calidad", 20, "https://playwright.dev/docs/intro", { alias: ["testing", "unit test", "unit tests", "unit testing", "pruebas unitarias", "pruebas automatizadas", "jest", "vitest", "playwright", "cypress", "selenium", "tdd", "e2e", "test automation"] }),
    h("arquitectura", "Arquitectura de software", "calidad", 50, "https://martinfowler.com/architecture/", { alias: ["arquitectura de software", "software architecture", "patrones de diseno", "design patterns", "solid", "clean architecture", "system design"] }),
    // Diseño y marketing
    h("figma", "Figma", "diseno", 15, "https://help.figma.com/", { alias: ["figma", "adobe xd", "sketch app"] }),
    h("ux", "Diseño de experiencia (UX)", "diseno", 40, "https://www.nngroup.com/articles/", { alias: ["ux", "ui/ux", "ux/ui", "experiencia de usuario", "user experience", "user research"], cerca: ["figma"] }),
    h("adobe", "Adobe Creative Cloud", "diseno", 40, "https://helpx.adobe.com/es/creative-cloud/tutorials-explore.html", { alias: ["photoshop", "illustrator", "indesign", "after effects", "premiere"] }),
    h("seo", "SEO", "marketing", 20, "https://developers.google.com/search/docs?hl=es", { alias: ["seo", "search console", "posicionamiento web"], cerca: ["webperf"] }),
    h("analitica", "Analítica web", "marketing", 15, "https://support.google.com/analytics", { alias: ["google analytics", "ga4", "gtm", "google tag manager", "mixpanel", "hotjar"] }),
    h("publicidad", "Publicidad digital", "marketing", 25, "https://skillshop.withgoogle.com/", { alias: ["google ads", "meta ads", "facebook ads", "paid media"] }),
    h("crm", "CRM", "marketing", 15, "https://academy.hubspot.com/es/", { alias: ["crm", "salesforce", "hubspot", "zoho"] }),
    // Gestión
    h("agil", "Metodologías ágiles", "gestion", 10, "https://scrumguides.org/", { alias: ["scrum", "kanban", "agile", "metodologias agiles", "agilidad", "jira", "sprints"] }),
    h("proyectos", "Gestión de proyectos", "gestion", 40, "https://www.pmi.org/", { alias: ["project management", "gestion de proyectos", "pmp", "jefe de proyecto", "jefatura de proyectos", "ms project"], cerca: ["agil"] }),
    h("producto", "Gestión de producto", "gestion", 40, "https://www.svpg.com/articles/", { alias: ["product management", "product owner", "product manager", "gestion de producto", "roadmap"], cerca: ["agil", "proyectos"] }),
    h("liderazgo", "Liderazgo de equipos", "gestion", 60, undefined, { alias: ["liderazgo", "liderar equipos", "liderar equipo", "team lead", "tech lead", "leadership", "gestion de equipos", "personas a cargo", "mentoring", "mentoria"] }),
    h("itil", "Soporte y mesa de ayuda (ITIL)", "gestion", 20, "https://www.axelos.com/certifications/itil-service-management", { alias: ["itil", "mesa de ayuda", "help desk", "helpdesk", "soporte ti", "soporte tecnico", "service desk"] }),
    h("docencia", "Docencia y capacitación", "gestion", 30, undefined, { alias: ["docencia", "capacitacion", "relator", "relatoria", "e-learning", "moodle", "diseno instruccional", "lms"] }),
    h("sap", "SAP", "oficina", 80, "https://learning.sap.com/", { alias: ["abap", "s/4hana", "sap fiori"], exacto: ["SAP"] }),
    h("odoo", "ERP", "oficina", 40, "https://www.odoo.com/documentation/", { alias: ["erp", "odoo", "defontana", "softland", "netsuite", "dynamics 365"] }),
    // Industria
    h("plc", "PLC", "industria", 60, "https://openplcproject.com/docs/", { alias: ["plc", "plcs", "tia portal", "ladder", "rslogix", "siemens s7", "allen bradley"] }),
    h("scada", "SCADA y HMI", "industria", 45, "https://inductiveuniversity.com/", { alias: ["scada", "hmi", "wincc", "ignition", "factorytalk", "intouch"], cerca: ["plc"] }),
    h("industrial-redes", "Redes industriales", "industria", 25, "https://www.modbus.org/", { alias: ["modbus", "profinet", "profibus", "opc ua", "opc-ua", "mqtt", "ethernet/ip"], cerca: ["redes", "plc"] }),
    h("iot", "IoT", "industria", 30, "https://docs.arduino.cc/", { alias: ["iot", "internet of things", "internet de las cosas", "arduino", "esp32", "raspberry pi"] }),
];

export const PORID = new Map(HABILIDADES.map((x) => [x.id, x]));
export const nombreHabilidad = (id: string) => PORID.get(id)?.nombre ?? id;

/** Minúsculas, sin acentos y con un solo espacio: así se comparan las ofertas y el CV. */
export function plano(texto: string): string {
    return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Bordes propios: \b no sirve con «c#», «c++» ni «.net»; «react» tampoco debe calzar dentro de «react.js» de otro alias. */
const ANTES = "(?<![\\p{L}\\p{N}_#+])", DESPUES = "(?![\\p{L}\\p{N}_#+]|\\.\\p{L}{2})";

/** Son unas 150 expresiones y prepararlas todas traba un teléfono casi medio segundo: cada una se arma la primera vez que hace falta. */
const alUsar = (armar: () => RegExp) => { let re: RegExp | undefined; return () => (re ??= armar()); };
const PATRONES = HABILIDADES.map((x) => {
    const formas = [...new Set([plano(x.nombre), ...(x.alias ?? [])])]
        // Los nombres que son una explicación («Manejo de estado (Redux…)») no se buscan tal cual: valen sus alias.
        .filter((f) => !(f === plano(x.nombre) && (/[()]/.test(f) || x.exacto?.some((e) => plano(e) === f))))
        .sort((a, b) => b.length - a.length);
    const exactas = x.exacto ?? [];
    return {
        id: x.id, formas, exactas,
        comun: formas.length ? alUsar(() => new RegExp(`${ANTES}(?:${formas.map((f) => (f.length <= 2 ? `(?<!\\.)${escapar(f)}` : escapar(f))).join("|")})${DESPUES}`, "u")) : null,
        exacto: exactas.length ? alUsar(() => new RegExp(`${ANTES}(?:${exactas.map(escapar).join("|")})${DESPUES}`, "u")) : null,
    };
});

/** «Go» solo cuenta como lenguaje si no es el verbo inglés («go to market», «Go beyond»). */
const VERBO_GO = /\bGo (?:to|live|beyond|above|the|for|into|ahead|deep)\b/g;

/** Las habilidades nombradas en un texto, en el orden del diccionario. */
export function detectar(texto: string): string[] {
    if (!texto) return [];
    const bajo = plano(texto), original = texto.replace(VERBO_GO, " ");
    // Primero si la palabra está, que es barato; la expresión solo confirma que esté entera.
    return PATRONES.filter((p) => (p.comun && p.formas.some((f) => bajo.includes(f)) && p.comun().test(bajo)) || (p.exacto && p.exactas.some((e) => original.includes(e)) && p.exacto().test(original))).map((p) => p.id);
}
