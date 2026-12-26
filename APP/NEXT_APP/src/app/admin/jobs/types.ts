export type CvVersionOption = {
    id: string;
    name: string;
    isDefault: boolean;
    updatedAt: string;
};

export type WorkMode = "ONSITE" | "HYBRID" | "REMOTE" | "UNSPECIFIED";

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
    REMOTE: "Remoto",
    HYBRID: "Híbrido",
    ONSITE: "Presencial",
    UNSPECIFIED: "No especificado",
};

export type VacancyItem = {
    id: string;
    source: string;
    sourceUrl: string | null;
    title: string;
    company: string;
    location: string | null;
    workMode: WorkMode;
    isActive: boolean;
    updatedAt: string;
    /** Sueldo escrito, líquido estimado y cuánto cambia frente al actual. */
    sueldo: { texto: string; liquidoMin: number | null; liquidoMax: number | null; pctMin: number | null; pctMax: number | null } | null;
    applicantsCount: number | null;
    decision: string | null;
    analyses: Array<{
        id: string;
        matchScore: number;
        createdAt: string;
    }>;
    _count: {
        analyses: number;
        applications: number;
    };
};

export type ApplicationStatus =
    | "PENDING"
    | "CV_ADAPTED"
    | "CV_SENT"
    | "SCREENING"
    | "TECH_TEST"
    | "INTERVIEW"
    | "OFFER"
    | "ACCEPTED"
    | "REJECTED"
    | "CLOSED";

export type ApplicationEvent = {
    id: string;
    toStatus: ApplicationStatus;
    fromStatus?: ApplicationStatus | null;
    note: string | null;
    createdAt: string;
};

export type ApplicationItem = {
    id: string;
    status: ApplicationStatus;
    company: string | null;
    roleTitle: string | null;
    notes: string | null;
    sourceUrl: string | null;
    lastStatusAt: string;
    appliedAt?: string | null;
    nextStep: string | null;
    nextStepAt: string | null;
    offerNet: number | null;
    vacancy: {
        id: string;
        title: string;
        company: string;
        sourceUrl: string | null;
        source: string;
        /** Postulantes en cada revisión, de la más antigua a la más nueva. */
        applicants: { count: number; at: string }[];
        applicantsCount: number | null;
    };
    analysis: {
        id: string;
        matchScore: number;
        missingSkills: string[];
    } | null;
    adaptation?: {
        id: string;
        mode: "ASSISTED" | "AUTO";
    } | null;
    cvVersion?: {
        id: string;
        name: string;
    } | null;
    events: ApplicationEvent[];
};

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
    PENDING: "Por postular",
    CV_ADAPTED: "CV listo",
    CV_SENT: "Enviada",
    SCREENING: "Primer filtro",
    TECH_TEST: "Prueba",
    INTERVIEW: "Entrevista",
    OFFER: "Oferta",
    ACCEPTED: "Aceptada",
    REJECTED: "Rechazada",
    CLOSED: "Cerrada",
};

/** Las fases en orden; rechazada y cerrada son salidas, no pasos. */
export const FASES: ApplicationStatus[] = ["PENDING", "CV_ADAPTED", "CV_SENT", "SCREENING", "TECH_TEST", "INTERVIEW", "OFFER", "ACCEPTED"];

export const STATUS_TERMINAL: Set<ApplicationStatus> = new Set(["ACCEPTED", "REJECTED", "CLOSED"]);

export const SOURCE_LABELS: Record<string, string> = {
    MANUAL: "Manual",
    LINKEDIN: "LinkedIn",
    COMPUTRABAJO: "Computrabajo",
    LABORUM: "Laborum",
    FIRSTJOB: "FirstJob",
    CHILE_EMPLEOS: "Chile Empleos",
    INDEED: "Indeed",
    GETONBOARD: "Get on Board",
    TRABAJANDO: "Trabajando.com",
    CHILETRABAJOS: "Chiletrabajos",
    HIRELINE: "Hireline",
    TORRE: "Torre",
    WORKANA: "Workana",
    TRABAJA_ESTADO: "Trabaja en el Estado",
    BNE: "BNE",
    REMOTIVE: "Remotive",
    HIMALAYAS: "Himalayas",
    REMOTEOK: "Remote OK",
    JOBICY: "Jobicy",
    WEWORKREMOTELY: "We Work Remotely",
    WORKINGNOMADS: "Working Nomads",
    OTHER: "Otro",
};
