import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { nombreCompleto } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { esAdmin, puedeEditarIntegrante, type Actor, type Ambito } from "@/lib/permisos";
import type { IntegranteInput } from "@/lib/validacion";

const CAMPOS: (keyof IntegranteInput)[] = ["dni", "nombres", "apellidos", "celular", "correo", "cargo", "unidadOrganica"];

/** Ámbitos (unidad ejecutora × sistema) de las inscripciones activas (pendientes o confirmadas) del integrante. */
export async function ambitosDeIntegrante(integranteId: number): Promise<Ambito[]> {
  const filas = await prisma.inscripcion.findMany({
    where: { integranteId, estado: { in: ["pendiente", "confirmado"] } },
    select: { unidadId: true, anexo: { select: { sistemaId: true } } },
  });
  const unicos = new Map(filas.map((f) => [`${f.unidadId}-${f.anexo.sistemaId}`, { unidadId: f.unidadId, sistemaId: f.anexo.sistemaId }]));
  return [...unicos.values()];
}

export async function actualizarIntegrante(actor: Actor, integranteId: number, datos: IntegranteInput) {
  const actual = await prisma.integrante.findUnique({ where: { id: integranteId } });
  if (!actual) throw new ErrorNoEncontrado("El integrante no existe.");
  if (!puedeEditarIntegrante(actor, await ambitosDeIntegrante(integranteId))) {
    throw new ErrorPermiso("El integrante está inscrito en unidades ejecutoras o sistemas que usted no gestiona.");
  }
  if (datos.dni !== actual.dni) {
    const otro = await prisma.integrante.findUnique({ where: { dni: datos.dni } });
    if (otro) throw new ErrorNegocio(`El DNI ${datos.dni} ya está registrado (${nombreCompleto(otro)}).`, "DNI_DUPLICADO");
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const integrante = await tx.integrante.update({ where: { id: integranteId }, data: datos });
      const cambios = diferencias(actual, integrante, CAMPOS);
      if (cambios) {
        await registrarActividad(tx, {
          event: "updated",
          subjectType: "Integrante",
          subjectId: integranteId,
          causerId: actor.id,
          description: `Actualizó los datos de ${nombreCompleto(integrante)} (DNI ${integrante.dni})`,
          properties: cambios,
        });
      }
      return integrante;
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ErrorNegocio("El DNI ya está registrado.", "DNI_DUPLICADO");
    }
    throw e;
  }
}

/** Solo administrador: elimina registros basura del formulario público (con todas sus inscripciones). */
export async function eliminarIntegrante(actor: Actor, integranteId: number) {
  if (!esAdmin(actor)) throw new ErrorPermiso("Solo el administrador puede eliminar integrantes.");
  const actual = await prisma.integrante.findUnique({
    where: { id: integranteId },
    include: { inscripciones: { include: { anexo: { select: { numero: true } }, unidad: { select: { nombreCorto: true } } } } },
  });
  if (!actual) throw new ErrorNoEncontrado("El integrante no existe.");
  await prisma.$transaction(async (tx) => {
    await tx.integrante.delete({ where: { id: integranteId } });
    await registrarActividad(tx, {
      event: "deleted",
      subjectType: "Integrante",
      subjectId: integranteId,
      causerId: actor.id,
      description: `Eliminó a ${nombreCompleto(actual)} (DNI ${actual.dni}) y sus ${actual.inscripciones.length} inscripción(es)`,
      properties: {
        old: {
          ...Object.fromEntries(CAMPOS.map((c) => [c, actual[c]])),
          inscripciones: actual.inscripciones.map((i) => ({ anexo: i.anexo.numero, unidad: i.unidad.nombreCorto, estado: i.estado })),
        },
      },
    });
  });
}

/** Autocompletado por DNI o nombre (registro manual desde la comisión). */
export async function buscarIntegrantes(texto: string, limite = 10) {
  const q = texto.replace(/\s+/g, " ").trim();
  if (q.length < 2) return [];
  const palabras = q.split(" ").slice(0, 5);
  return prisma.integrante.findMany({
    where: {
      AND: palabras.map((p) => ({
        OR: [
          { dni: { contains: p } },
          { nombres: { contains: p, mode: "insensitive" as const } },
          { apellidos: { contains: p, mode: "insensitive" as const } },
        ],
      })),
    },
    orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
    take: limite,
  });
}
