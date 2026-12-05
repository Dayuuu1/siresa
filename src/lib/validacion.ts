import { z } from "zod";
import { ESTADOS_REVISION, ROLES_ASIGNACION } from "./dominio";
import { esFechaISOValida } from "./fechas";
import { limpiarTexto, normalizarMayus } from "./texto";

export const REGEX_CODIGO_CONTRALORIA = /^E[A-Z0-9]\d{4}$/;
export const REGEX_DNI = /^\d{8}$/;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REGEX_TELEFONO = /^[0-9+()\s-]{6,15}$/;

/** Texto opcional: '' → null, colapsa espacios, valida longitud. */
export const textoOpcional = (max: number, etiqueta: string) =>
  z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v))
    .refine((v) => v === null || v.length <= max, `${etiqueta}: máximo ${max} caracteres.`);

const mayusculas = (min: number, max: number, mensaje: string) =>
  z
    .string({ error: mensaje })
    .transform(normalizarMayus)
    .refine((v) => v.length >= min && v.length <= max, mensaje);

export const idSchema = z.coerce.number({ error: "Identificador inválido." }).int().positive("Identificador inválido.");

export const fechaISOSchema = (etiqueta: string) =>
  z.string({ error: `${etiqueta}: requerida.` }).trim().refine(esFechaISOValida, `${etiqueta}: fecha inválida.`);

/** '' del formulario → undefined */
const vacioAUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

// ─── Persona ───────────────────────────────────────────────────────────────────
export const personaSchema = z.object({
  codigoContraloria: z
    .string({ error: "Ingrese el código Contraloría." })
    .transform(normalizarMayus)
    .refine(
      (v) => REGEX_CODIGO_CONTRALORIA.test(v),
      "Código Contraloría inválido. Formato: E + letra o dígito + 4 dígitos (ej. EA1283).",
    ),
  dni: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v))
    .refine((v) => v === null || REGEX_DNI.test(v), "El DNI debe tener exactamente 8 dígitos."),
  nombres: mayusculas(2, 100, "Ingrese los nombres (2 a 100 caracteres)."),
  apellidos: mayusculas(2, 100, "Ingrese los apellidos (2 a 100 caracteres)."),
  cargo: textoOpcional(150, "Cargo"),
  correo: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v)?.toLowerCase() ?? null)
    .refine((v) => v === null || (v.length <= 150 && REGEX_CORREO.test(v)), "Correo electrónico inválido."),
  telefono: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v))
    .refine((v) => v === null || REGEX_TELEFONO.test(v), "Teléfono inválido (6 a 15 dígitos)."),
});
export type PersonaInput = z.output<typeof personaSchema>;

// ─── Responsables ante Contraloría ─────────────────────────────────────────────
const rolAsignacionSchema = z.enum(ROLES_ASIGNACION, { error: "Seleccione un rol válido." });
const resolucionPrincipalSchema = z.preprocess(vacioAUndefined, z.enum(["baja", "alterno"]).optional());

export const responsableSchema = z.object({
  unidadId: idSchema,
  sistemaId: idSchema,
  personaId: z.coerce.number({ error: "Seleccione una persona." }).int().positive("Seleccione una persona."),
  rol: rolAsignacionSchema,
  documentoDesignacion: textoOpcional(150, "Documento de designación"),
  fechaInicio: fechaISOSchema("Fecha de inicio"),
  resolucionPrincipal: resolucionPrincipalSchema,
  motivoBajaPrincipal: textoOpcional(255, "Motivo de baja"),
});
export type ResponsableInput = z.output<typeof responsableSchema>;

export const cambioRolSchema = z.object({
  responsableId: idSchema,
  rol: rolAsignacionSchema,
  resolucionPrincipal: resolucionPrincipalSchema,
  motivoBajaPrincipal: textoOpcional(255, "Motivo de baja"),
});

export const motivoSchema = (minimo = 5) =>
  z
    .string({ error: "Indique el motivo." })
    .transform((v) => limpiarTexto(v) ?? "")
    .refine((v) => v.length >= minimo, `Indique el motivo (mínimo ${minimo} caracteres).`)
    .refine((v) => v.length <= 255, "Motivo: máximo 255 caracteres.");

export const bajaSchema = z.object({
  responsableId: idSchema,
  fechaFin: fechaISOSchema("Fecha de baja"),
  motivoBaja: motivoSchema(5),
});

export const designacionSchema = z.object({
  responsableId: idSchema,
  documentoDesignacion: textoOpcional(150, "Documento de designación"),
});

// ─── Anexos: revisión ──────────────────────────────────────────────────────────
export const revisionSchema = z.object({
  anexoId: idSchema,
  unidadId: idSchema,
  estadoRevision: z.enum(ESTADOS_REVISION, { error: "Seleccione un estado de revisión válido." }),
  profesionalAsignado: textoOpcional(200, "Profesional asignado"),
  fechaRevision: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v))
    .refine((v) => v === null || esFechaISOValida(v), "Fecha de revisión inválida."),
  observaciones: textoOpcional(3000, "Observaciones"),
});
export type RevisionInput = z.output<typeof revisionSchema>;

// ─── Integrantes / inscripción pública ─────────────────────────────────────────
/** Acepta "987 654 321", "+51 987654321", etc. y deja 9 dígitos. */
export function normalizarCelular(v: string): string {
  const digitos = v.replace(/\D/g, "");
  return digitos.length === 11 && digitos.startsWith("51") ? digitos.slice(2) : digitos;
}

export const integranteSchema = z.object({
  dni: z
    .string({ error: "Ingrese su DNI." })
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => REGEX_DNI.test(v), "El DNI debe tener exactamente 8 dígitos."),
  nombres: mayusculas(2, 100, "Ingrese sus nombres (2 a 100 caracteres)."),
  apellidos: mayusculas(2, 100, "Ingrese sus apellidos (2 a 100 caracteres)."),
  celular: z
    .string({ error: "Ingrese su número de celular." })
    .transform(normalizarCelular)
    .refine((v) => /^9\d{8}$/.test(v), "Ingrese un celular válido de 9 dígitos que empiece con 9."),
  correo: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v)?.toLowerCase() ?? null)
    .refine((v) => v === null || (v.length <= 150 && REGEX_CORREO.test(v)), "Correo electrónico inválido."),
  cargo: textoOpcional(150, "Cargo"),
  unidadOrganica: textoOpcional(200, "Oficina / unidad orgánica"),
});
export type IntegranteInput = z.output<typeof integranteSchema>;

export const inscripcionPublicaSchema = integranteSchema.extend({
  unidadId: z.coerce.number({ error: "Unidad ejecutora inválida." }).int().positive("Unidad ejecutora inválida."),
  sistemaId: z.coerce.number({ error: "Seleccione un sistema administrativo." }).int().positive("Seleccione un sistema administrativo."),
  anexoIds: z
    .array(z.coerce.number().int().positive())
    .min(1, "Seleccione al menos un anexo.")
    .max(100, "Demasiados anexos seleccionados."),
});
export type InscripcionPublicaInput = z.output<typeof inscripcionPublicaSchema>;

// ─── Utilidades ────────────────────────────────────────────────────────────────
export function erroresDeCampos(error: z.ZodError): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const issue of error.issues) {
    const clave = issue.path.join(".") || "_";
    if (!salida[clave]) salida[clave] = issue.message;
  }
  return salida;
}

/** FormData → objeto plano (solo valores de texto). */
export function datosFormulario(fd: FormData): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") salida[k] = v;
  return salida;
}
