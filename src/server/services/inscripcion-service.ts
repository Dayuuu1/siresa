import { Prisma, type EstadoInscripcion } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { registrarActividad } from "@/lib/auditoria";
import { ETIQUETA_ESTADO_INSCRIPCION, nombreCompleto } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { puedeEditarIntegrante, puedeGestionarInscripcion, type Actor } from "@/lib/permisos";
import type { InscripcionPublicaInput, IntegranteInput } from "@/lib/validacion";
import { inscripcionDisponible, obtenerConfigInscripcion } from "./configuracion-service";
import { sistemasDeIntegrante } from "./integrante-service";

/**
 * Inscripción de integrantes por anexo.
 *  - Formulario público (sin sesión): crea o reutiliza al integrante (por DNI) y deja
 *    cada anexo elegido como «pendiente».
 *  - El administrador / operador del sistema confirma, rechaza o retira.
 *  - Cupos referenciales: el número de casilleros del Excel no limita la inscripción.
 */

export type ResultadoInscripcionPublica = {
  integranteId: number;
  nombre: string;
  sistema: string;
  nuevas: string[];
  reactivadas: string[];
  yaRegistradas: string[];
  datosActualizados: boolean;
};

const SUBJECT = "Inscripcion";

function datosPersonales(i: IntegranteInput) {
  return {
    dni: i.dni,
    nombres: i.nombres,
    apellidos: i.apellidos,
    celular: i.celular,
    correo: i.correo,
    cargo: i.cargo,
    unidadOrganica: i.unidadOrganica,
  };
}

// ─── Formulario público ────────────────────────────────────────────────────────
export async function registrarInscripcionPublica(input: InscripcionPublicaInput): Promise<ResultadoInscripcionPublica> {
  const disponibilidad = inscripcionDisponible(await obtenerConfigInscripcion());
  if (!disponibilidad.disponible) throw new ErrorNegocio(disponibilidad.motivo!, "INSCRIPCION_CERRADA");

  const sistema = await prisma.sistemaAdministrativo.findFirst({ where: { id: input.sistemaId, activo: true } });
  if (!sistema) throw new ErrorNegocio("Seleccione un sistema administrativo válido.", "SISTEMA_INVALIDO");

  const anexoIds = [...new Set(input.anexoIds)];
  const anexos = await prisma.anexo.findMany({
    where: { id: { in: anexoIds }, sistemaId: sistema.id },
    orderBy: { orden: "asc" },
  });
  if (anexos.length !== anexoIds.length) {
    throw new ErrorNegocio("Uno o más anexos no pertenecen al sistema seleccionado.", "ANEXO_INVALIDO");
  }

  const datos = datosPersonales(input);
  const snapshot = { ...datos, sistemaId: sistema.id, enviadoEn: new Date().toISOString() } as Prisma.InputJsonValue;

  try {
    return await prisma.$transaction(async (tx) => {
      let integrante = await tx.integrante.findUnique({
        where: { dni: datos.dni },
        include: { inscripciones: true },
      });
      let datosActualizados = false;

      if (!integrante) {
        integrante = { ...(await tx.integrante.create({ data: datos })), inscripciones: [] };
      } else if (!integrante.inscripciones.some((i) => i.estado === "confirmado")) {
        // Aún no validado por la comisión: se actualizan sus datos con lo último enviado.
        await tx.integrante.update({ where: { id: integrante.id }, data: { ...datos, unidadOrganica: datos.unidadOrganica ?? undefined } });
        datosActualizados = true;
      }
      // Si ya tiene inscripciones confirmadas, sus datos no se modifican desde el formulario
      // público; lo enviado queda en datosEnviados para que el administrador lo revise.

      const nuevas: string[] = [];
      const reactivadas: string[] = [];
      const yaRegistradas: string[] = [];

      for (const anexo of anexos) {
        const existente = integrante.inscripciones.find((i) => i.anexoId === anexo.id);
        if (!existente) {
          await tx.inscripcion.create({
            data: { integranteId: integrante.id, anexoId: anexo.id, estado: "pendiente", origen: "formulario", datosEnviados: snapshot },
          });
          nuevas.push(anexo.numero);
        } else if (existente.estado === "rechazado" || existente.estado === "retirado") {
          await tx.inscripcion.update({
            where: { id: existente.id },
            data: { estado: "pendiente", motivo: null, revisadoPorId: null, revisadoEn: null, datosEnviados: snapshot },
          });
          reactivadas.push(anexo.numero);
        } else {
          if (existente.estado === "pendiente") {
            await tx.inscripcion.update({ where: { id: existente.id }, data: { datosEnviados: snapshot } });
          }
          yaRegistradas.push(anexo.numero);
        }
      }

      if (nuevas.length || reactivadas.length) {
        await registrarActividad(tx, {
          event: "created",
          logName: "inscripcion_publica",
          subjectType: "Integrante",
          subjectId: integrante.id,
          causerId: null,
          description: `Inscripción por formulario: DNI ${datos.dni} – ${nombreCompleto(datos)} en anexo(s) ${[...nuevas, ...reactivadas].join(", ")}`,
          properties: { attributes: { ...datos, anexos: [...nuevas, ...reactivadas] } },
        });
      }

      return {
        integranteId: integrante.id,
        nombre: nombreCompleto(datos),
        sistema: sistema.nombre,
        nuevas,
        reactivadas,
        yaRegistradas,
        datosActualizados,
      };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ErrorNegocio("Su registro se está procesando en otra pestaña. Espere un momento e intente nuevamente.", "CONFLICTO");
    }
    throw e;
  }
}

// ─── Gestión (administrador / operador del sistema) ────────────────────────────
async function cargarInscripcion(id: number) {
  const ins = await prisma.inscripcion.findUnique({ where: { id }, include: { anexo: true, integrante: true } });
  if (!ins) throw new ErrorNoEncontrado("La inscripción no existe.");
  return ins;
}

async function cambiarEstado(
  actor: Actor,
  id: number,
  estado: EstadoInscripcion,
  permitidosDesde: EstadoInscripcion[],
  motivo: string | null,
) {
  const ins = await cargarInscripcion(id);
  if (!puedeGestionarInscripcion(actor, ins.anexo)) throw new ErrorPermiso("No gestiona el sistema de este anexo.");
  if (!permitidosDesde.includes(ins.estado)) {
    throw new ErrorNegocio(
      `No se puede pasar de «${ETIQUETA_ESTADO_INSCRIPCION[ins.estado]}» a «${ETIQUETA_ESTADO_INSCRIPCION[estado]}».`,
      "ESTADO_INVALIDO",
    );
  }
  return prisma.$transaction(async (tx) => {
    const actualizada = await tx.inscripcion.update({
      where: { id },
      data: { estado, motivo, revisadoPorId: actor.id, revisadoEn: new Date() },
    });
    await registrarActividad(tx, {
      event: estado,
      subjectType: SUBJECT,
      subjectId: id,
      causerId: actor.id,
      description: `${ETIQUETA_ESTADO_INSCRIPCION[estado]}: ${nombreCompleto(ins.integrante)} (DNI ${ins.integrante.dni}) en el anexo ${ins.anexo.numero}`,
      properties: { old: { estado: ins.estado }, attributes: { estado, motivo } },
    });
    return actualizada;
  });
}

function exigirMotivo(motivo: string | null | undefined): string {
  const m = motivo?.trim() ?? "";
  if (m.length < 5) throw new ErrorNegocio("Indique el motivo (mínimo 5 caracteres).", "MOTIVO_REQUERIDO");
  return m.slice(0, 255);
}

export const confirmarInscripcion = async (actor: Actor, id: number) =>
  cambiarEstado(actor, id, "confirmado", ["pendiente", "rechazado", "retirado"], null);

export const rechazarInscripcion = async (actor: Actor, id: number, motivo: string) =>
  cambiarEstado(actor, id, "rechazado", ["pendiente"], exigirMotivo(motivo));

/** Retirar a un integrante ya confirmado (se conserva en el historial). */
export const retirarInscripcion = async (actor: Actor, id: number, motivo: string) =>
  cambiarEstado(actor, id, "retirado", ["confirmado"], exigirMotivo(motivo));

/** Confirmación masiva: devuelve cuántas se confirmaron y cuáles se omitieron. */
export async function confirmarVarias(actor: Actor, ids: number[]) {
  let confirmadas = 0;
  const omitidas: { id: number; motivo: string }[] = [];
  for (const id of [...new Set(ids)]) {
    try {
      await confirmarInscripcion(actor, id);
      confirmadas++;
    } catch (e) {
      omitidas.push({ id, motivo: e instanceof Error ? e.message : "Error" });
    }
  }
  return { confirmadas, omitidas };
}

/** Registro directo por la comisión (queda confirmado). */
export async function inscribirManual(actor: Actor, input: { integrante: IntegranteInput; anexoId: number }) {
  const anexo = await prisma.anexo.findUnique({ where: { id: input.anexoId } });
  if (!anexo) throw new ErrorNoEncontrado("El anexo no existe.");
  if (!puedeGestionarInscripcion(actor, anexo)) throw new ErrorPermiso("No gestiona el sistema de este anexo.");

  const datos = datosPersonales(input.integrante);
  const existente = await prisma.integrante.findUnique({ where: { dni: datos.dni } });
  // Si ya existe y está en sistemas que el operador no gestiona, se le inscribe sin modificar sus datos.
  const puedeActualizarDatos = !existente || puedeEditarIntegrante(actor, await sistemasDeIntegrante(existente.id));

  return prisma.$transaction(async (tx) => {
    const integrante = existente
      ? puedeActualizarDatos
        ? await tx.integrante.update({ where: { id: existente.id }, data: datos })
        : existente
      : await tx.integrante.create({ data: datos });

    const previa = await tx.inscripcion.findUnique({
      where: { integranteId_anexoId: { integranteId: integrante.id, anexoId: anexo.id } },
    });
    if (previa?.estado === "confirmado") {
      throw new ErrorNegocio(`${nombreCompleto(integrante)} ya es integrante confirmado del anexo ${anexo.numero}.`, "DUPLICADO");
    }
    const ins = previa
      ? await tx.inscripcion.update({
          where: { id: previa.id },
          data: { estado: "confirmado", motivo: null, revisadoPorId: actor.id, revisadoEn: new Date() },
        })
      : await tx.inscripcion.create({
          data: {
            integranteId: integrante.id,
            anexoId: anexo.id,
            estado: "confirmado",
            origen: "manual",
            revisadoPorId: actor.id,
            revisadoEn: new Date(),
          },
        });
    await registrarActividad(tx, {
      event: "created",
      subjectType: SUBJECT,
      subjectId: ins.id,
      causerId: actor.id,
      description: `Registró a ${nombreCompleto(integrante)} (DNI ${integrante.dni}) como integrante del anexo ${anexo.numero}`,
      properties: { attributes: { ...datos, anexo: anexo.numero, estado: "confirmado" } },
    });
    return ins;
  });
}
