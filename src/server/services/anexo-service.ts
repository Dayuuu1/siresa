import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { ETIQUETA_ESTADO_REVISION } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { fechaDesdeISO, hoyISO } from "@/lib/fechas";
import { puedeRevisarAnexo, type Actor } from "@/lib/permisos";
import type { RevisionInput } from "@/lib/validacion";

const CAMPOS_REVISION = ["estadoRevision", "profesionalAsignado", "fechaRevision", "observaciones"];

/** Columnas de avance del Consolidado: estado, profesional asignado, fecha de revisión, observaciones. */
export async function actualizarRevision(actor: Actor, input: RevisionInput) {
  const anexo = await prisma.anexo.findUnique({ where: { id: input.anexoId } });
  if (!anexo) throw new ErrorNoEncontrado("El anexo no existe.");
  if (!puedeRevisarAnexo(actor, anexo)) throw new ErrorPermiso("No gestiona el sistema de este anexo.");

  if (input.fechaRevision && input.fechaRevision > hoyISO()) {
    throw new ErrorNegocio("La fecha de revisión no puede ser posterior a hoy.", "FECHA_INVALIDA");
  }
  if (input.estadoRevision === "observado" && !input.observaciones) {
    throw new ErrorNegocio("Registre las observaciones del anexo observado.", "OBSERVACION_REQUERIDA");
  }
  if (input.estadoRevision === "no_aplica" && !input.observaciones) {
    throw new ErrorNegocio("Justifique en observaciones por qué el anexo no aplica.", "JUSTIFICACION_REQUERIDA");
  }

  // Si pasa a un estado distinto de pendiente sin fecha, se registra la de hoy.
  const fechaISO =
    input.fechaRevision ?? (input.estadoRevision !== "pendiente" && input.estadoRevision !== anexo.estadoRevision ? hoyISO() : null);

  return prisma.$transaction(async (tx) => {
    const actualizado = await tx.anexo.update({
      where: { id: anexo.id },
      data: {
        estadoRevision: input.estadoRevision,
        profesionalAsignado: input.profesionalAsignado,
        fechaRevision: fechaISO ? fechaDesdeISO(fechaISO) : anexo.fechaRevision,
        observaciones: input.observaciones,
      },
    });
    const cambios = diferencias(anexo, actualizado, CAMPOS_REVISION);
    if (cambios) {
      await registrarActividad(tx, {
        event: "updated",
        subjectType: "Anexo",
        subjectId: anexo.id,
        causerId: actor.id,
        description: `Revisión del anexo ${anexo.numero}: ${ETIQUETA_ESTADO_REVISION[input.estadoRevision]}`,
        properties: cambios,
      });
    }
    return actualizado;
  });
}
