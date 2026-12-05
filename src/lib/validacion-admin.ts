import { z } from "zod";
import { ROLES_USUARIO } from "./dominio";
import { esFechaISOValida } from "./fechas";
import { limpiarTexto, slugificar } from "./texto";
import { idSchema, textoOpcional } from "./validacion";
import { ICONOS_DISPONIBLES } from "@/components/ui/icono-sistema";

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Igual que el CHECK «sistemas_slug_formato» de la base de datos. */
export const REGEX_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function esEnlaceWeb(v: string): boolean {
  try {
    const url = new URL(v);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Enlace web opcional (Drive, SharePoint…): '' → null. */
const enlaceOpcional = (etiqueta: string, max = 500) =>
  z
    .string()
    .nullish()
    .transform((v) => (v ?? "").trim() || null)
    .refine((v) => v === null || v.length <= max, `${etiqueta}: máximo ${max} caracteres.`)
    .refine((v) => v === null || esEnlaceWeb(v), `${etiqueta}: ingrese un enlace completo que empiece con https://`);

/** '' o null del formulario → undefined */
const vacioAUndefined = (v: unknown) => (v === "" || v === null ? undefined : v);

/** Texto de una línea obligatorio: colapsa espacios y valida longitud. */
const textoRequerido = (max: number, etiqueta: string, min = 1) =>
  z
    .string({ error: `${etiqueta}: requerido.` })
    .transform((v) => limpiarTexto(v) ?? "")
    .refine((v) => v.length >= min, min > 1 ? `${etiqueta}: mínimo ${min} caracteres.` : `${etiqueta}: requerido.`)
    .refine((v) => v.length <= max, `${etiqueta}: máximo ${max} caracteres.`);

/** Normaliza texto multilínea: conserva saltos de línea, recorta cada línea y colapsa espacios. */
export function normalizarMultilinea(v: string): string {
  return v
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const multilineaRequerido = (max: number, etiqueta: string) =>
  z
    .string({ error: `${etiqueta}: requerido.` })
    .transform(normalizarMultilinea)
    .refine((v) => v.length > 0, `${etiqueta}: requerido.`)
    .refine((v) => v.length <= max, `${etiqueta}: máximo ${max} caracteres.`);

/** Lista de unidades (una por línea): sin líneas vacías; '' → null. */
const listaLineas = (max: number, etiqueta: string) =>
  z
    .string()
    .nullish()
    .transform((v) => {
      const lineas = (v ?? "")
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter(Boolean);
      return lineas.length ? lineas.join("\n") : null;
    })
    .refine((v) => v === null || v.length <= max, `${etiqueta}: máximo ${max} caracteres.`);

// ─── Usuarios ──────────────────────────────────────────────────────────────────
export const usuarioSchema = z
  .object({
    id: z.preprocess(vacioAUndefined, idSchema.optional()),
    name: textoRequerido(150, "Nombre", 3),
    email: z
      .string({ error: "Ingrese el correo." })
      .transform((v) => v.trim().toLowerCase())
      .refine((v) => v.length <= 150 && REGEX_CORREO.test(v), "Correo electrónico inválido."),
    rol: z.enum(ROLES_USUARIO, { error: "Seleccione un rol válido." }),
    sistemaIds: z.array(z.coerce.number().int().positive()).default([]),
    unidadIds: z.array(z.coerce.number().int().positive()).default([]),
    activo: z.boolean(),
    password: z
      .string()
      .nullish()
      .transform((v) => v ?? "")
      .refine((v) => v === "" || v.length >= 8, "La contraseña debe tener al menos 8 caracteres.")
      .refine((v) => v.length <= 72, "La contraseña admite como máximo 72 caracteres."),
  })
  .superRefine((d, ctx) => {
    if (!d.id && !d.password) {
      ctx.addIssue({ code: "custom", path: ["password"], message: "Ingrese una contraseña (mínimo 8 caracteres)." });
    }
  });
export type UsuarioInput = z.output<typeof usuarioSchema>;

// ─── Configuración del formulario de inscripción ───────────────────────────────
export const configInscripcionSchema = z.object({
  abierta: z.boolean(),
  fechaCierre: z
    .string()
    .nullish()
    .transform((v) => limpiarTexto(v))
    .refine((v) => v === null || esFechaISOValida(v), "Fecha de cierre inválida."),
  mensaje: z
    .string()
    .nullish()
    .transform((v) => normalizarMultilinea(v ?? ""))
    .refine((v) => v.length <= 1000, "Mensaje: máximo 1000 caracteres."),
  enlaceConsolidado: enlaceOpcional("Enlace al consolidado"),
});
export type ConfigInscripcionInput = z.output<typeof configInscripcionSchema>;

// ─── Catálogo: sistemas ────────────────────────────────────────────────────────
export const sistemaCatalogoSchema = z.object({
  id: idSchema,
  nombre: textoRequerido(150, "Nombre", 3),
  denominacion: textoRequerido(200, "Denominación en el formato", 3),
  enteRector: textoRequerido(200, "Ente rector", 2),
  archivoFuente: textoOpcional(200, "Archivo fuente"),
  unidadResponsable: textoRequerido(250, "Unidad responsable principal", 3),
  dependeDe: textoOpcional(100, "Depende de"),
  icono: z.string().refine((v) => ICONOS_DISPONIBLES.includes(v), "Seleccione un ícono válido."),
  enlaceFormato: enlaceOpcional("Enlace del formato de anexos"),
  activo: z.boolean(),
});
export type SistemaCatalogoInput = z.output<typeof sistemaCatalogoSchema>;

// ─── Catálogo: unidades ejecutoras ─────────────────────────────────────────────
export const unidadCatalogoSchema = z.object({
  id: idSchema,
  nombre: textoRequerido(200, "Nombre de la unidad ejecutora", 3),
  nombreCorto: textoRequerido(80, "Nombre corto", 2),
  codigo: textoOpcional(10, "Código"),
  slug: z
    .string({ error: "Enlace de inscripción: requerido." })
    .transform(slugificar)
    .refine((v) => v.length >= 2 && v.length <= 60, "Enlace de inscripción: de 2 a 60 caracteres (letras, números y guiones).")
    .refine((v) => REGEX_SLUG.test(v), "Enlace de inscripción: use solo letras, números y guiones."),
  titular: textoOpcional(150, "Titular"),
  cargoTitular: textoOpcional(150, "Cargo del titular"),
  activo: z.boolean(),
});
export type UnidadCatalogoInput = z.output<typeof unidadCatalogoSchema>;

// ─── Catálogo: anexos ──────────────────────────────────────────────────────────
export const anexoCatalogoSchema = z.object({
  id: idSchema,
  titulo: textoRequerido(300, "Título del anexo", 3),
  informacion: multilineaRequerido(5000, "Información que contiene"),
  fuente: multilineaRequerido(5000, "Fuente de información"),
  baseNormativa: multilineaRequerido(5000, "Base normativa"),
  enteRector: textoRequerido(200, "Ente rector", 2),
  unidadResponsable: textoRequerido(250, "Unidad responsable", 3),
  unidadesAportan: listaLineas(3000, "Unidades que aportan información"),
  criterioAsignacion: z
    .string()
    .nullish()
    .transform((v) => {
      const t = normalizarMultilinea(v ?? "");
      return t.length ? t : null;
    })
    .refine((v) => v === null || v.length <= 3000, "Criterio de asignación: máximo 3000 caracteres."),
  cuposReferencia: z.coerce
    .number({ error: "Ingrese los cupos referenciales." })
    .int("Los cupos deben ser un número entero.")
    .min(1, "Los cupos referenciales deben ser al menos 1.")
    .max(100, "Los cupos referenciales no deben superar 100."),
});
export type AnexoCatalogoInput = z.output<typeof anexoCatalogoSchema>;
