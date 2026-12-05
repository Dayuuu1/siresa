import { Prisma, type RolAsignacion } from "@prisma/client";
import { prisma, type Tx } from "@/lib/prisma";
import { registrarActividad } from "@/lib/auditoria";
import { eliminarArchivo, guardarPdfDesignacion, type ArchivoSubido } from "@/lib/archivos";
import { ETIQUETA_ROL_ASIGNACION, etiquetaSistema, nombreContraloria } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { fechaDesdeISO, hoyISO, isoDesdeFecha } from "@/lib/fechas";
import { puedeEliminarResponsable, puedeGestionarResponsables, type Actor } from "@/lib/permisos";

/**
 * Responsables de cada sistema ante la plataforma de la Contraloría, en cada unidad ejecutora.
 *  - N responsables vigentes por sistema y UE
 *  - máx. 1 principal vigente; al asignar otro se pide: dar de baja al anterior o pasarlo a alterno
 *  - no se duplica a la misma persona vigente en el mismo sistema
 *  - no se elimina: se da de baja (solo el administrador elimina registros erróneos)
 */

export type ResolucionPrincipal = "baja" | "alterno";

export type AsignarResponsableInput = {
  unidadId: number;
  sistemaId: number;
  personaId: number;
  rol: RolAsignacion;
  fechaInicio: string; // YYYY-MM-DD
  documentoDesignacion?: string | null;
  archivo?: ArchivoSubido | null;
  resolucionPrincipal?: ResolucionPrincipal;
  motivoBajaPrincipal?: string | null;
};

const SUBJECT = "Responsable";
type PersonaNombre = Parameters<typeof nombreContraloria>[0];

async function cargarAmbito(sistemaId: number, unidadId: number) {
  const [sistema, unidad] = await Promise.all([
    prisma.sistemaAdministrativo.findUnique({ where: { id: sistemaId } }),
    prisma.unidadEjecutora.findUnique({ where: { id: unidadId } }),
  ]);
  if (!sistema) throw new ErrorNoEncontrado("El sistema administrativo no existe.");
  if (!unidad) throw new ErrorNoEncontrado("La unidad ejecutora no existe.");
  return { sistema, unidad };
}

async function cargarResponsable(id: number) {
  const r = await prisma.responsable.findUnique({ where: { id }, include: { persona: true, sistema: true, unidad: true } });
  if (!r) throw new ErrorNoEncontrado("La asignación no existe.");
  return r;
}

/** «05. Tesorería – Salud» para la auditoría */
const etiquetaAmbito = (sistema: { numero: number; nombre: string }, unidad: { nombreCorto: string }) =>
  `${etiquetaSistema(sistema)} – ${unidad.nombreCorto}`;

function principalExistenteError(principal: { id: number; persona: PersonaNombre }) {
  return new ErrorNegocio(
    `El sistema ya tiene un responsable principal vigente: ${nombreContraloria(principal.persona)}. ` +
      "Indique si se le da de baja o si pasa a ser alterno.",
    "PRINCIPAL_EXISTENTE",
    { responsableId: principal.id, nombre: nombreContraloria(principal.persona) },
  );
}

function motivoValido(motivo: string | null | undefined): string {
  const m = motivo?.trim() ?? "";
  if (m.length < 5) {
    throw new ErrorNegocio("Indique el motivo de baja del principal anterior (mínimo 5 caracteres).", "MOTIVO_REQUERIDO");
  }
  return m.slice(0, 255);
}

async function resolverPrincipalAnterior(
  tx: Tx,
  actor: Actor,
  principal: { id: number; fechaInicio: Date; persona: PersonaNombre },
  resolucion: ResolucionPrincipal,
  fechaBajaISO: string,
  motivo: string | null | undefined,
  etiqueta: string,
) {
  if (resolucion === "baja") {
    const motivoBaja = motivoValido(motivo);
    if (fechaBajaISO < isoDesdeFecha(principal.fechaInicio)) {
      throw new ErrorNegocio("La fecha de inicio no puede ser anterior al inicio del principal actual.", "FECHA_INVALIDA");
    }
    await tx.responsable.update({
      where: { id: principal.id },
      data: { fechaFin: fechaDesdeISO(fechaBajaISO), motivoBaja },
    });
    await registrarActividad(tx, {
      event: "baja",
      subjectType: SUBJECT,
      subjectId: principal.id,
      causerId: actor.id,
      description: `Baja de ${nombreContraloria(principal.persona)} como principal en ${etiqueta}`,
      properties: { attributes: { fechaFin: fechaBajaISO, motivoBaja } },
    });
  } else {
    await tx.responsable.update({ where: { id: principal.id }, data: { rol: "alterno" } });
    await registrarActividad(tx, {
      event: "updated",
      subjectType: SUBJECT,
      subjectId: principal.id,
      causerId: actor.id,
      description: `${nombreContraloria(principal.persona)} pasa de principal a alterno en ${etiqueta}`,
      properties: { old: { rol: "principal" }, attributes: { rol: "alterno" } },
    });
  }
}

const esConflictoUnico = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const ERROR_CONCURRENCIA = () =>
  new ErrorNegocio(
    "Otro usuario modificó los responsables de este sistema al mismo tiempo. Recargue la página e intente nuevamente.",
    "CONFLICTO",
  );

// ─── Asignar ───────────────────────────────────────────────────────────────────
export async function asignarResponsable(actor: Actor, input: AsignarResponsableInput) {
  const { sistema, unidad } = await cargarAmbito(input.sistemaId, input.unidadId);
  if (!puedeGestionarResponsables(actor, { sistemaId: sistema.id, unidadId: unidad.id })) throw new ErrorPermiso();

  const persona = await prisma.persona.findFirst({ where: { id: input.personaId, deletedAt: null } });
  if (!persona) throw new ErrorNoEncontrado("La persona no existe.");
  if (!persona.activo) throw new ErrorNegocio("La persona está inactiva. Actívela antes de asignarla.", "PERSONA_INACTIVA");

  const duplicada = await prisma.responsable.findFirst({
    where: { unidadId: unidad.id, sistemaId: sistema.id, personaId: persona.id, fechaFin: null },
  });
  if (duplicada) {
    throw new ErrorNegocio(`${nombreContraloria(persona)} ya es responsable vigente de este sistema en ${unidad.nombreCorto}.`, "DUPLICADO");
  }
  if (input.fechaInicio > hoyISO()) {
    throw new ErrorNegocio("La fecha de inicio no puede ser posterior a hoy.", "FECHA_INVALIDA");
  }

  const principalActual =
    input.rol === "principal"
      ? await prisma.responsable.findFirst({
          where: { unidadId: unidad.id, sistemaId: sistema.id, rol: "principal", fechaFin: null },
          include: { persona: true },
        })
      : null;
  if (principalActual && !input.resolucionPrincipal) throw principalExistenteError(principalActual);
  if (principalActual && input.resolucionPrincipal === "baja") motivoValido(input.motivoBajaPrincipal);

  const rutaArchivo = input.archivo ? await guardarPdfDesignacion(input.archivo) : null;
  const etiqueta = etiquetaAmbito(sistema, unidad);

  try {
    return await prisma.$transaction(async (tx) => {
      if (principalActual && input.resolucionPrincipal) {
        await resolverPrincipalAnterior(
          tx,
          actor,
          principalActual,
          input.resolucionPrincipal,
          input.fechaInicio,
          input.motivoBajaPrincipal,
          etiqueta,
        );
      }
      const nuevo = await tx.responsable.create({
        data: {
          unidadId: unidad.id,
          sistemaId: sistema.id,
          personaId: persona.id,
          rol: input.rol,
          fechaInicio: fechaDesdeISO(input.fechaInicio),
          documentoDesignacion: input.documentoDesignacion ?? null,
          archivoDesignacion: rutaArchivo,
          registradoPorId: actor.id,
        },
      });
      await registrarActividad(tx, {
        event: "created",
        subjectType: SUBJECT,
        subjectId: nuevo.id,
        causerId: actor.id,
        description: `Asignó a ${nombreContraloria(persona)} como ${ETIQUETA_ROL_ASIGNACION[input.rol].toLowerCase()} en ${etiqueta}`,
        properties: {
          attributes: {
            unidadId: unidad.id,
            sistemaId: sistema.id,
            personaId: persona.id,
            rol: input.rol,
            fechaInicio: input.fechaInicio,
            documentoDesignacion: input.documentoDesignacion ?? null,
            archivoDesignacion: rutaArchivo,
          },
        },
      });
      return nuevo;
    });
  } catch (e) {
    await eliminarArchivo(rutaArchivo);
    if (esConflictoUnico(e)) throw ERROR_CONCURRENCIA();
    throw e;
  }
}

// ─── Cambiar rol ───────────────────────────────────────────────────────────────
export async function cambiarRol(
  actor: Actor,
  input: { responsableId: number; rol: RolAsignacion; resolucionPrincipal?: ResolucionPrincipal; motivoBajaPrincipal?: string | null },
) {
  const r = await cargarResponsable(input.responsableId);
  if (!puedeGestionarResponsables(actor, r)) throw new ErrorPermiso();
  if (r.fechaFin) throw new ErrorNegocio("La asignación ya fue dada de baja.", "NO_VIGENTE");
  if (r.rol === input.rol) throw new ErrorNegocio("La asignación ya tiene ese rol.", "SIN_CAMBIOS");

  const principalActual =
    input.rol === "principal"
      ? await prisma.responsable.findFirst({
          where: { unidadId: r.unidadId, sistemaId: r.sistemaId, rol: "principal", fechaFin: null, id: { not: r.id } },
          include: { persona: true },
        })
      : null;
  if (principalActual && !input.resolucionPrincipal) throw principalExistenteError(principalActual);

  const etiqueta = etiquetaAmbito(r.sistema, r.unidad);
  try {
    return await prisma.$transaction(async (tx) => {
      if (principalActual && input.resolucionPrincipal) {
        const hoy = hoyISO();
        const inicioAnterior = isoDesdeFecha(principalActual.fechaInicio);
        await resolverPrincipalAnterior(
          tx,
          actor,
          principalActual,
          input.resolucionPrincipal,
          hoy < inicioAnterior ? inicioAnterior : hoy,
          input.motivoBajaPrincipal,
          etiqueta,
        );
      }
      const actualizado = await tx.responsable.update({ where: { id: r.id }, data: { rol: input.rol } });
      await registrarActividad(tx, {
        event: "updated",
        subjectType: SUBJECT,
        subjectId: r.id,
        causerId: actor.id,
        description: `Cambió el rol de ${nombreContraloria(r.persona)} de ${ETIQUETA_ROL_ASIGNACION[r.rol].toLowerCase()} a ${ETIQUETA_ROL_ASIGNACION[input.rol].toLowerCase()} en ${etiqueta}`,
        properties: { old: { rol: r.rol }, attributes: { rol: input.rol } },
      });
      return actualizado;
    });
  } catch (e) {
    if (esConflictoUnico(e)) throw ERROR_CONCURRENCIA();
    throw e;
  }
}

// ─── Dar de baja ───────────────────────────────────────────────────────────────
export async function darDeBaja(actor: Actor, input: { responsableId: number; fechaFin: string; motivoBaja: string }) {
  const r = await cargarResponsable(input.responsableId);
  if (!puedeGestionarResponsables(actor, r)) throw new ErrorPermiso();
  if (r.fechaFin) throw new ErrorNegocio("La asignación ya fue dada de baja.", "NO_VIGENTE");

  const motivo = input.motivoBaja?.trim() ?? "";
  if (motivo.length < 5) throw new ErrorNegocio("Indique el motivo de la baja (mínimo 5 caracteres).", "MOTIVO_REQUERIDO");
  if (input.fechaFin < isoDesdeFecha(r.fechaInicio)) {
    throw new ErrorNegocio("La fecha de baja no puede ser anterior a la fecha de inicio.", "FECHA_INVALIDA");
  }
  if (input.fechaFin > hoyISO()) throw new ErrorNegocio("La fecha de baja no puede ser posterior a hoy.", "FECHA_INVALIDA");

  return prisma.$transaction(async (tx) => {
    const actualizado = await tx.responsable.update({
      where: { id: r.id },
      data: { fechaFin: fechaDesdeISO(input.fechaFin), motivoBaja: motivo.slice(0, 255) },
    });
    await registrarActividad(tx, {
      event: "baja",
      subjectType: SUBJECT,
      subjectId: r.id,
      causerId: actor.id,
      description: `Dio de baja a ${nombreContraloria(r.persona)} (${ETIQUETA_ROL_ASIGNACION[r.rol].toLowerCase()}) en ${etiquetaAmbito(r.sistema, r.unidad)}`,
      properties: { attributes: { fechaFin: input.fechaFin, motivoBaja: motivo } },
    });
    return actualizado;
  });
}

// ─── Documento de designación ──────────────────────────────────────────────────
export async function actualizarDesignacion(
  actor: Actor,
  input: { responsableId: number; documentoDesignacion: string | null; archivo?: ArchivoSubido | null; quitarArchivo?: boolean },
) {
  const r = await cargarResponsable(input.responsableId);
  if (!puedeGestionarResponsables(actor, r)) throw new ErrorPermiso();

  const nuevaRuta = input.archivo ? await guardarPdfDesignacion(input.archivo) : undefined;
  const archivoFinal = nuevaRuta ?? (input.quitarArchivo ? null : r.archivoDesignacion);
  try {
    const actualizado = await prisma.$transaction(async (tx) => {
      const a = await tx.responsable.update({
        where: { id: r.id },
        data: { documentoDesignacion: input.documentoDesignacion, archivoDesignacion: archivoFinal },
      });
      await registrarActividad(tx, {
        event: "updated",
        subjectType: SUBJECT,
        subjectId: r.id,
        causerId: actor.id,
        description: `Actualizó el documento de designación de ${nombreContraloria(r.persona)} en ${etiquetaAmbito(r.sistema, r.unidad)}`,
        properties: {
          old: { documentoDesignacion: r.documentoDesignacion, archivoDesignacion: r.archivoDesignacion },
          attributes: { documentoDesignacion: input.documentoDesignacion, archivoDesignacion: archivoFinal },
        },
      });
      return a;
    });
    if (r.archivoDesignacion && r.archivoDesignacion !== archivoFinal) await eliminarArchivo(r.archivoDesignacion);
    return actualizado;
  } catch (e) {
    await eliminarArchivo(nuevaRuta);
    throw e;
  }
}

// ─── Eliminar registro erróneo (solo administrador) ────────────────────────────
export async function eliminarResponsable(actor: Actor, responsableId: number) {
  if (!puedeEliminarResponsable(actor)) throw new ErrorPermiso("Solo el administrador puede eliminar registros.");
  const r = await cargarResponsable(responsableId);
  await prisma.$transaction(async (tx) => {
    await tx.responsable.delete({ where: { id: r.id } });
    await registrarActividad(tx, {
      event: "deleted",
      subjectType: SUBJECT,
      subjectId: r.id,
      causerId: actor.id,
      description: `Eliminó (registro erróneo) la asignación de ${nombreContraloria(r.persona)} en ${etiquetaAmbito(r.sistema, r.unidad)}`,
      properties: {
        old: {
          unidadId: r.unidadId,
          sistemaId: r.sistemaId,
          personaId: r.personaId,
          rol: r.rol,
          fechaInicio: r.fechaInicio,
          fechaFin: r.fechaFin,
          motivoBaja: r.motivoBaja,
          documentoDesignacion: r.documentoDesignacion,
          archivoDesignacion: r.archivoDesignacion,
        },
      },
    });
  });
  await eliminarArchivo(r.archivoDesignacion);
}
