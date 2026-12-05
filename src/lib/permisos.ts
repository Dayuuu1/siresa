import type { RolUsuario } from "@prisma/client";

/**
 * Políticas de autorización (funciones puras: se usan en páginas, Server Actions,
 * Route Handlers y servicios).
 *
 *  administrador → todo (incluye usuarios, catálogos, configuración y auditoría)
 *  operador      → ve todo; gestiona revisión de anexos, inscripciones y responsables
 *                  SOLO en las unidades ejecutoras (user_unidad) y sistemas (user_sistema)
 *                  que tiene asignados: puede modificar si la UE y el sistema son suyos
 *  consulta      → solo lectura y exportación
 */
export type Actor = { id: number; rol: RolUsuario; sistemaIds: number[]; unidadIds: number[] };
/** Ámbito de un dato: el sistema administrativo y la unidad ejecutora a la que pertenece. */
export type Ambito = { sistemaId: number; unidadId: number };

export const esAdmin = (a: Actor) => a.rol === "administrador";
export const esOperador = (a: Actor) => a.rol === "operador";
export const esConsulta = (a: Actor) => a.rol === "consulta";

/** ¿Puede modificar datos de ese sistema en esa unidad ejecutora (anexos, inscripciones, responsables)? */
export function puedeGestionar(a: Actor, ambito: Ambito): boolean {
  return esAdmin(a) || (esOperador(a) && a.unidadIds.includes(ambito.unidadId) && a.sistemaIds.includes(ambito.sistemaId));
}

/** Revisión de anexo en una UE: estado, profesional asignado, fecha y observaciones. */
export const puedeRevisarAnexo = (a: Actor, ambito: Ambito) => puedeGestionar(a, ambito);

/** Confirmar / rechazar / retirar inscripciones de un anexo en una UE. */
export const puedeGestionarInscripcion = (a: Actor, ambito: Ambito) => puedeGestionar(a, ambito);

/** Editar datos de un integrante: admin, o el operador si todas sus inscripciones activas están en su ámbito. */
export function puedeEditarIntegrante(a: Actor, ambitosDelIntegrante: Ambito[]): boolean {
  if (esAdmin(a)) return true;
  if (!esOperador(a)) return false;
  return ambitosDelIntegrante.every((x) => puedeGestionar(a, x));
}

// ─── Responsables ante Contraloría ─────────────────────────────────────────────
export const puedeGestionarResponsables = (a: Actor, ambito: Ambito) => puedeGestionar(a, ambito);
/** Solo el administrador elimina un registro creado por error (queda en auditoría). */
export const puedeEliminarResponsable = (a: Actor) => esAdmin(a);
export const puedeCrearPersona = (a: Actor) => esAdmin(a) || esOperador(a);

// ─── Generales ─────────────────────────────────────────────────────────────────
/** Usuarios, catálogos, configuración del formulario y auditoría. */
export const puedeAdministrar = (a: Actor) => esAdmin(a);
export const puedeExportar = (_a: Actor) => true;
/** Para mostrar u ocultar controles de edición en la UI. */
export const puedeEditarAlgo = (a: Actor) => !esConsulta(a);
/** Personas (responsables Contraloría): misma regla que integrantes, según sus asignaciones vigentes. */
export const puedeEditarPersona = (a: Actor, ambitosVigentes: Ambito[]) => puedeEditarIntegrante(a, ambitosVigentes);
export const puedeEliminarPersona = (a: Actor) => esAdmin(a);
