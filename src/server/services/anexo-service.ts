import type { EstadoRevision, RevisionAnexo } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { ETIQUETA_ESTADO_REVISION } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { fechaDesdeISO, hoyISO } from "@/lib/fechas";
import { puedeRevisarAnexo, type Actor } from "@/lib/permisos";
import type { RevisionInput } from "@/lib/validacion";

const CAMPOS_REVISION = ["estadoRevision", "profesionalAsignado", "fechaRevision", "observaciones"];

/** Revisión de un anexo en una UE (sin registro = Pendiente). */
export type Revision = Pick<RevisionAnexo, "estadoRevision" | "profesionalAsignado" | "fechaRevision" | "observaciones">;
export const REVISION_PENDIENTE: Revision = { estadoRevision: "pendiente", profesionalAsignado: null, fechaRevision: null, observaciones: null };

/** Revisiones de una UE por anexo (los anexos sin registro quedan como Pendiente al consultarlos). */
export async function revisionesDeUnidad(unidadId: number, anexoIds?: number[]): Promise<Map<number, Revision>> {
  const filas = await prisma.revisionAnexo.findMany({
    where: { unidadId, ...(anexoIds ? { anexoId: { in: anexoIds } } : {}) },
  });
  return new Map(filas.map((r) => [r.anexoId, r]));
}

export const estadoDe = (mapa: Map<number, Revision>, anexoId: number): EstadoRevision =>
  mapa.get(anexoId)?.estadoRevision ?? "pendiente";

/** Columnas de avance del Consolidado (en una UE): estado, profesional asignado, fecha de revisión, observaciones. */
export async function actualizarRevision(actor: Actor, input: RevisionInput) {
  const [anexo, unidad] = await Promise.all([
    prisma.anexo.findUnique({ where: { id: input.anexoId } }),
    prisma.unidadEjecutora.findUnique({ where: { id: input.unidadId } }),
  ]);
  if (!anexo) throw new ErrorNoEncontrado("El anexo no existe.");
  if (!unidad) throw new ErrorNoEncontrado("La unidad ejecutora no existe.");
  if (!puedeRevisarAnexo(actor, { sistemaId: anexo.sistemaId, unidadId: unidad.id })) {
    throw new ErrorPermiso("No gestiona este sistema en esta unidad ejecutora.");
  }

  if (input.fechaRevision && input.fechaRevision > hoyISO()) {
    throw new ErrorNegocio("La fecha de revisión no puede ser posterior a hoy.", "FECHA_INVALIDA");
  }
  if (input.estadoRevision === "observado" && !input.observaciones) {
    throw new ErrorNegocio("Registre las observaciones del anexo observado.", "OBSERVACION_REQUERIDA");
  }
  if (input.estadoRevision === "no_aplica" && !input.observaciones) {
    throw new ErrorNegocio("Justifique en observaciones por qué el anexo no aplica.", "JUSTIFICACION_REQUERIDA");
  }

  const clave = { unidadId_anexoId: { unidadId: unidad.id, anexoId: anexo.id } };
  const actual = (await prisma.revisionAnexo.findUnique({ where: clave })) ?? REVISION_PENDIENTE;

  // Si pasa a un estado distinto de pendiente sin fecha, se registra la de hoy.
  const fechaISO =
    input.fechaRevision ?? (input.estadoRevision !== "pendiente" && input.estadoRevision !== actual.estadoRevision ? hoyISO() : null);
  const datos = {
    estadoRevision: input.estadoRevision,
    profesionalAsignado: input.profesionalAsignado,
    fechaRevision: fechaISO ? fechaDesdeISO(fechaISO) : actual.fechaRevision,
    observaciones: input.observaciones,
  };

  return prisma.$transaction(async (tx) => {
    const guardada = await tx.revisionAnexo.upsert({
      where: clave,
      update: datos,
      create: { unidadId: unidad.id, anexoId: anexo.id, ...datos },
    });
    const cambios = diferencias(actual, guardada, CAMPOS_REVISION);
    if (cambios) {
      await registrarActividad(tx, {
        event: "updated",
        subjectType: "Anexo",
        subjectId: anexo.id,
        causerId: actor.id,
        description: `Revisión del anexo ${anexo.numero} (${unidad.nombreCorto}): ${ETIQUETA_ESTADO_REVISION[input.estadoRevision]}`,
        properties: cambios,
      });
    }
    return guardada;
  });
}
