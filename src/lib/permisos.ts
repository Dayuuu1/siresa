import type { RolUsuario } from "@prisma/client";

/**
 * Políticas de autorización (funciones puras: se usan en páginas, Server Actions,
 * Route Handlers y servicios).
 *
 *  administrador → todo (incluye usuarios, catálogos, configuración y auditoría)
 *  operador      → ve todo; gestiona revisión de anexos, inscripciones y responsables
 *                  SOLO de los sistemas que tiene asignados (tabla user_sistema)
 *  consulta      → solo lectura y exportación
 */
export type Actor = { id: number; rol: RolUsuario; sistemaIds: number[] };

type ConSistema = { sistemaId: number };

export const esAdmin = (a: Actor) => a.rol === "administrador";
export const esOperador = (a: Actor) => a.rol === "operador";
export const esConsulta = (a: Actor) => a.rol === "consulta";

/** ¿Puede modificar datos del sistema (anexos, inscripciones, responsables)? */
export function puedeGestionarSistema(a: Actor, sistemaId: number): boolean {
  return esAdmin(a) || (esOperador(a) && a.sistemaIds.includes(sistemaId));
}

/** Revisión de anexo: estado, profesional asignado, fecha y observaciones. */
export const puedeRevisarAnexo = (a: Actor, anexo: ConSistema) => puedeGestionarSistema(a, anexo.sistemaId);

/** Confirmar / rechazar / retirar inscripciones de un anexo. */
export const puedeGestionarInscripcion = (a: Actor, anexo: ConSistema) => puedeGestionarSistema(a, anexo.sistemaId);

/** Editar datos de un integrante: admin, o el operador si todas sus inscripciones activas son de sus sistemas. */
export function puedeEditarIntegrante(a: Actor, sistemasDelIntegrante: number[]): boolean {
  if (esAdmin(a)) return true;
  if (!esOperador(a)) return false;
  return sistemasDelIntegrante.every((id) => a.sistemaIds.includes(id));
}

// ─── Responsables ante Contraloría ─────────────────────────────────────────────
export const puedeGestionarResponsables = (a: Actor, s: ConSistema) => puedeGestionarSistema(a, s.sistemaId);
/** Solo el administrador elimina un registro creado por error (queda en auditoría). */
export const puedeEliminarResponsable = (a: Actor) => esAdmin(a);
export const puedeCrearPersona = (a: Actor) => esAdmin(a) || esOperador(a);

// ─── Generales ─────────────────────────────────────────────────────────────────
/** Usuarios, catálogos, configuración del formulario y auditoría. */
export const puedeAdministrar = (a: Actor) => esAdmin(a);
export const puedeExportar = (_a: Actor) => true;
/** Para mostrar u ocultar controles de edición en la UI. */
export const puedeEditarAlgo = (a: Actor) => !esConsulta(a);

/** Personas (responsables Contraloría): misma regla que integrantes, según sus sistemas vigentes. */
export const puedeEditarPersona = (a: Actor, sistemasVigentes: number[]) => puedeEditarIntegrante(a, sistemasVigentes);
export const puedeEliminarPersona = (a: Actor) => esAdmin(a);
