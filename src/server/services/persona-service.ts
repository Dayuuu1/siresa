import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { nombreContraloria } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { puedeCrearPersona, puedeEditarPersona, puedeEliminarPersona, type Actor, type Ambito } from "@/lib/permisos";
import type { PersonaInput } from "@/lib/validacion";

const SUBJECT = "Persona";
const CAMPOS: (keyof PersonaInput)[] = ["codigoContraloria", "dni", "nombres", "apellidos", "cargo", "correo", "telefono"];

/** Ámbitos (UE × sistema) donde la persona es responsable vigente (para la política de edición). */
export async function ambitosVigentesDePersona(personaId: number): Promise<Ambito[]> {
  const filas = await prisma.responsable.findMany({
    where: { personaId, fechaFin: null },
    select: { sistemaId: true, unidadId: true },
  });
  return filas;
}

async function validarUnicidad(datos: PersonaInput, excluirId?: number) {
  const codigo = await prisma.persona.findUnique({ where: { codigoContraloria: datos.codigoContraloria } });
  if (codigo && codigo.id !== excluirId) {
    throw new ErrorNegocio(
      codigo.deletedAt
        ? `El código ${datos.codigoContraloria} pertenece a una persona eliminada. Contacte al administrador.`
        : `Ya existe una persona con el código ${datos.codigoContraloria}: ${nombreContraloria(codigo)}.`,
      "CODIGO_DUPLICADO",
      { campo: "codigoContraloria", personaId: codigo.id },
    );
  }
  if (datos.dni) {
    const dni = await prisma.persona.findUnique({ where: { dni: datos.dni } });
    if (dni && dni.id !== excluirId) {
      throw new ErrorNegocio(`El DNI ${datos.dni} ya está registrado (${nombreContraloria(dni)}).`, "DNI_DUPLICADO", {
        campo: "dni",
        personaId: dni.id,
      });
    }
  }
}

function traducirUnico(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ErrorNegocio("El código Contraloría o el DNI ya están registrados.", "DUPLICADO");
  }
  throw e;
}

export async function crearPersona(actor: Actor, datos: PersonaInput) {
  if (!puedeCrearPersona(actor)) throw new ErrorPermiso();
  await validarUnicidad(datos);
  try {
    return await prisma.$transaction(async (tx) => {
      const persona = await tx.persona.create({ data: { ...datos, activo: true } });
      await registrarActividad(tx, {
        event: "created",
        subjectType: SUBJECT,
        subjectId: persona.id,
        causerId: actor.id,
        description: `Registró a ${nombreContraloria(persona)}`,
        properties: { attributes: datos },
      });
      return persona;
    });
  } catch (e) {
    traducirUnico(e);
  }
}

export async function actualizarPersona(actor: Actor, personaId: number, datos: PersonaInput) {
  const actual = await prisma.persona.findFirst({ where: { id: personaId, deletedAt: null } });
  if (!actual) throw new ErrorNoEncontrado("La persona no existe.");
  if (!puedeEditarPersona(actor, await ambitosVigentesDePersona(personaId))) {
    throw new ErrorPermiso("La persona es responsable vigente de sistemas que usted no gestiona.");
  }
  await validarUnicidad(datos, personaId);
  try {
    return await prisma.$transaction(async (tx) => {
      const persona = await tx.persona.update({ where: { id: personaId }, data: datos });
      const cambios = diferencias(actual, persona, CAMPOS);
      if (cambios) {
        await registrarActividad(tx, {
          event: "updated",
          subjectType: SUBJECT,
          subjectId: persona.id,
          causerId: actor.id,
          description: `Actualizó los datos de ${nombreContraloria(persona)}`,
          properties: cambios,
        });
      }
      return persona;
    });
  } catch (e) {
    traducirUnico(e);
  }
}

/** RN-06: no se puede desactivar a una persona con asignaciones vigentes. */
export async function cambiarEstadoPersona(actor: Actor, personaId: number, activo: boolean) {
  const actual = await prisma.persona.findFirst({ where: { id: personaId, deletedAt: null } });
  if (!actual) throw new ErrorNoEncontrado("La persona no existe.");
  if (!puedeEditarPersona(actor, await ambitosVigentesDePersona(personaId))) throw new ErrorPermiso();
  if (actual.activo === activo) return actual;

  if (!activo) {
    const vigentes = await prisma.responsable.count({ where: { personaId, fechaFin: null } });
    if (vigentes > 0) {
      throw new ErrorNegocio(
        `No se puede desactivar: ${nombreContraloria(actual)} es responsable vigente de ${vigentes} sistema(s). Dé de baja esas asignaciones primero.`,
        "TIENE_VIGENTES",
      );
    }
  }
  return prisma.$transaction(async (tx) => {
    const persona = await tx.persona.update({ where: { id: personaId }, data: { activo } });
    await registrarActividad(tx, {
      event: "updated",
      subjectType: SUBJECT,
      subjectId: personaId,
      causerId: actor.id,
      description: `${activo ? "Activó" : "Desactivó"} a ${nombreContraloria(actual)}`,
      properties: { old: { activo: actual.activo }, attributes: { activo } },
    });
    return persona;
  });
}

/** Eliminación lógica (soft delete), solo administrador y sin asignaciones vigentes. */
export async function eliminarPersona(actor: Actor, personaId: number) {
  if (!puedeEliminarPersona(actor)) throw new ErrorPermiso("Solo el administrador puede eliminar personas.");
  const actual = await prisma.persona.findFirst({ where: { id: personaId, deletedAt: null } });
  if (!actual) throw new ErrorNoEncontrado("La persona no existe.");
  const vigentes = await prisma.responsable.count({ where: { personaId, fechaFin: null } });
  if (vigentes > 0) {
    throw new ErrorNegocio("No se puede eliminar: la persona es responsable vigente de algún sistema.", "TIENE_VIGENTES");
  }
  await prisma.$transaction(async (tx) => {
    await tx.persona.update({ where: { id: personaId }, data: { deletedAt: new Date(), activo: false } });
    await registrarActividad(tx, {
      event: "deleted",
      subjectType: SUBJECT,
      subjectId: personaId,
      causerId: actor.id,
      description: `Eliminó a ${nombreContraloria(actual)}`,
    });
  });
}

/** Autocompletado por código, DNI o nombre. */
export async function buscarPersonas(texto: string, limite = 10) {
  const q = texto.replace(/\s+/g, " ").trim();
  if (q.length < 2) return [];
  const palabras = q.split(" ").slice(0, 5);
  const personas = await prisma.persona.findMany({
    where: {
      deletedAt: null,
      AND: palabras.map((p) => ({
        OR: [
          { codigoContraloria: { contains: p, mode: "insensitive" as const } },
          { dni: { contains: p } },
          { nombres: { contains: p, mode: "insensitive" as const } },
          { apellidos: { contains: p, mode: "insensitive" as const } },
        ],
      })),
    },
    orderBy: [{ apellidos: "asc" }, { nombres: "asc" }],
    take: limite,
    include: { _count: { select: { responsabilidades: { where: { fechaFin: null } } } } },
  });
  return personas.map((p) => ({
    id: p.id,
    codigoContraloria: p.codigoContraloria,
    dni: p.dni,
    nombres: p.nombres,
    apellidos: p.apellidos,
    cargo: p.cargo,
    activo: p.activo,
    nombreContraloria: nombreContraloria(p),
    responsabilidadesVigentes: p._count.responsabilidades,
  }));
}
export type PersonaBuscada = Awaited<ReturnType<typeof buscarPersonas>>[number];
