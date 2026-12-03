import type { EstadoInscripcion, EstadoRevision, RolAsignacion, RolUsuario } from "@prisma/client";

export const ENTIDAD = "GOBIERNO REGIONAL MADRE DE DIOS";
export const TITULO_RCT = "Rendición de Cuentas y Transferencia – Sección I: Sistemas Administrativos";

export const ROLES_ASIGNACION = ["principal", "alterno", "apoyo"] as const satisfies readonly RolAsignacion[];
export const ROLES_USUARIO = ["administrador", "operador", "consulta"] as const satisfies readonly RolUsuario[];
export const ESTADOS_REVISION = [
  "pendiente",
  "en_revision",
  "observado",
  "conforme",
  "no_aplica",
] as const satisfies readonly EstadoRevision[];
export const ESTADOS_INSCRIPCION = [
  "pendiente",
  "confirmado",
  "rechazado",
  "retirado",
] as const satisfies readonly EstadoInscripcion[];

export const ETIQUETA_ROL_ASIGNACION: Record<RolAsignacion, string> = {
  principal: "Principal",
  alterno: "Alterno",
  apoyo: "Apoyo",
};

export const ETIQUETA_ROL_USUARIO: Record<RolUsuario, string> = {
  administrador: "Administrador",
  operador: "Operador",
  consulta: "Consulta",
};

/** Mismos textos que la lista desplegable del Excel. */
export const ETIQUETA_ESTADO_REVISION: Record<EstadoRevision, string> = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  observado: "Observado",
  conforme: "Conforme",
  no_aplica: "No aplica (justificado)",
};

export const ETIQUETA_ESTADO_INSCRIPCION: Record<EstadoInscripcion, string> = {
  pendiente: "Pendiente",
  confirmado: "Confirmado",
  rechazado: "Rechazado",
  retirado: "Retirado",
};

/** Clases Tailwind para insignias de estado de revisión. */
export const COLOR_ESTADO_REVISION: Record<EstadoRevision, string> = {
  pendiente: "bg-slate-100 text-slate-700 ring-slate-300",
  en_revision: "bg-sky-50 text-sky-800 ring-sky-300",
  observado: "bg-amber-50 text-amber-800 ring-amber-300",
  conforme: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  no_aplica: "bg-violet-50 text-violet-800 ring-violet-300",
};

export const COLOR_ESTADO_INSCRIPCION: Record<EstadoInscripcion, string> = {
  pendiente: "bg-amber-50 text-amber-800 ring-amber-300",
  confirmado: "bg-emerald-50 text-emerald-800 ring-emerald-300",
  rechazado: "bg-red-50 text-red-700 ring-red-300",
  retirado: "bg-slate-100 text-slate-600 ring-slate-300",
};

/** Un anexo cuenta como revisado si está Conforme o No aplica (igual que el Excel). */
export const ESTADOS_REVISADOS: EstadoRevision[] = ["conforme", "no_aplica"];

/** % revisado = (Conforme + No aplica) / N° de anexos — fórmula de la hoja «Resumen». */
export function porcentajeRevisado(conteo: Partial<Record<EstadoRevision, number>>, total: number): number {
  if (total <= 0) return 0;
  const revisados = (conteo.conforme ?? 0) + (conteo.no_aplica ?? 0);
  return Math.round((revisados / total) * 1000) / 10;
}

type PersonaNombre = { codigoContraloria: string; nombres: string; apellidos: string };

/** Formato de la plataforma de Contraloría: `CODIGO-NOMBRES, APELLIDOS` */
export function nombreContraloria(p: PersonaNombre): string {
  return `${p.codigoContraloria}-${p.nombres}, ${p.apellidos}`;
}

export function nombreCompleto(p: { nombres: string; apellidos: string }): string {
  return `${p.nombres} ${p.apellidos}`;
}

/** "Planeamiento Estratégico" (n° 1) → "01. Planeamiento Estratégico" como en el Excel */
export function etiquetaSistema(s: { numero: number; nombre: string }): string {
  return `${String(s.numero).padStart(2, "0")}. ${s.nombre}`;
}

export function formatPorcentaje(valor: number): string {
  return `${Number.isInteger(valor) ? valor : valor.toFixed(1)} %`;
}

/** Unidades que aportan: el Excel las separa por salto de línea. */
export function listaUnidades(texto: string | null | undefined): string[] {
  return (texto ?? "")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
