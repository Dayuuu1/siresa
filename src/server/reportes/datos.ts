import type { EstadoInscripcion, EstadoRevision } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ESTADOS_REVISADOS, ESTADOS_REVISION, nombreContraloria, porcentajeRevisado } from "@/lib/dominio";
import { REVISION_PENDIENTE, revisionesDeUnidad } from "@/server/services/anexo-service";

/**
 * Datos para los reportes de una unidad ejecutora: sistemas activos → anexos (con la revisión de
 * esa UE) → integrantes (inscripciones de esa UE), con los conteos que usa la hoja «Resumen».
 */
export async function obtenerDatosRct(opciones: { unidadId: number; incluirPendientes?: boolean; sistemaId?: number }) {
  const estados: EstadoInscripcion[] = opciones.incluirPendientes ? ["confirmado", "pendiente"] : ["confirmado"];
  const { unidadId } = opciones;

  const [sistemas, revisiones] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({
      where: { activo: true, ...(opciones.sistemaId ? { id: opciones.sistemaId } : {}) },
      orderBy: { numero: "asc" },
      include: {
        anexos: {
          orderBy: { orden: "asc" },
          include: { inscripciones: { where: { unidadId, estado: { in: estados } }, include: { integrante: true } } },
        },
        responsables: { where: { unidadId, fechaFin: null }, include: { persona: true }, orderBy: { fechaInicio: "asc" } },
      },
    }),
    revisionesDeUnidad(unidadId),
  ]);

  return sistemas.map((s) => {
    const conteo = Object.fromEntries(ESTADOS_REVISION.map((e) => [e, 0])) as Record<EstadoRevision, number>;

    const anexos = s.anexos.map(({ inscripciones, ...a }) => {
      const revision = revisiones.get(a.id) ?? REVISION_PENDIENTE;
      conteo[revision.estadoRevision]++;
      return {
        ...a,
        estadoRevision: revision.estadoRevision,
        profesionalAsignado: revision.profesionalAsignado,
        fechaRevision: revision.fechaRevision,
        observaciones: revision.observaciones,
        // Confirmados primero; luego por apellidos y nombres
        integrantes: [...inscripciones]
          .sort(
            (x, y) =>
              Number(x.estado !== "confirmado") - Number(y.estado !== "confirmado") ||
              x.integrante.apellidos.localeCompare(y.integrante.apellidos, "es") ||
              x.integrante.nombres.localeCompare(y.integrante.nombres, "es"),
          )
          .map((i) => ({ ...i.integrante, estado: i.estado, origen: i.origen, inscritoEn: i.createdAt, inscripcionId: i.id })),
      };
    });

    const confirmados = anexos.reduce((n, a) => n + a.integrantes.filter((i) => i.estado === "confirmado").length, 0);
    const cupos = anexos.reduce((n, a) => n + a.cuposReferencia, 0);
    const principal = s.responsables.find((r) => r.rol === "principal");

    return {
      id: s.id,
      numero: s.numero,
      codigo: s.codigo,
      nombre: s.nombre,
      denominacion: s.denominacion,
      enteRector: s.enteRector,
      archivoFuente: s.archivoFuente,
      enlaceFormato: s.enlaceFormato,
      unidadResponsable: s.unidadResponsable,
      dependeDe: s.dependeDe,
      anexos,
      conteo,
      totalAnexos: anexos.length,
      porcentaje: porcentajeRevisado(conteo, anexos.length),
      confirmados,
      cupos,
      responsablePrincipal: principal ? nombreContraloria(principal.persona) : null,
      responsables: s.responsables.map((r) => ({ rol: r.rol, nombre: nombreContraloria(r.persona) })),
    };
  });
}

export type SistemaReporte = Awaited<ReturnType<typeof obtenerDatosRct>>[number];
export type AnexoReporte = SistemaReporte["anexos"][number];

/** Una fila por inscripción (todas las situaciones), de una UE o de todas. */
export async function obtenerDirectorio(unidadId?: number) {
  return prisma.inscripcion.findMany({
    where: unidadId ? { unidadId } : {},
    include: {
      integrante: true,
      anexo: { include: { sistema: true } },
      unidad: { select: { nombreCorto: true, orden: true } },
      revisadoPor: { select: { name: true } },
    },
    orderBy: [
      { unidad: { orden: "asc" } },
      { anexo: { orden: "asc" } },
      { integrante: { apellidos: "asc" } },
      { integrante: { nombres: "asc" } },
    ],
  });
}
export type FilaDirectorio = Awaited<ReturnType<typeof obtenerDirectorio>>[number];

/** Anexos de una UE que aún no están Conformes ni «No aplica». */
export async function obtenerAnexosPendientes(unidadId: number) {
  const [anexos, revisiones] = await Promise.all([
    prisma.anexo.findMany({ where: { sistema: { activo: true } }, include: { sistema: true }, orderBy: { orden: "asc" } }),
    revisionesDeUnidad(unidadId),
  ]);
  return anexos
    .map((a) => ({ ...a, ...(revisiones.get(a.id) ?? REVISION_PENDIENTE) }))
    .filter((a) => !ESTADOS_REVISADOS.includes(a.estadoRevision));
}
export type AnexoPendiente = Awaited<ReturnType<typeof obtenerAnexosPendientes>>[number];

/** Totales globales para encabezados de reportes. */
export function totalesRct(sistemas: SistemaReporte[]) {
  const totalAnexos = sistemas.reduce((n, s) => n + s.totalAnexos, 0);
  const conteo = Object.fromEntries(
    ESTADOS_REVISION.map((e) => [e, sistemas.reduce((n, s) => n + s.conteo[e], 0)]),
  ) as Record<EstadoRevision, number>;
  return {
    totalAnexos,
    conteo,
    porcentaje: porcentajeRevisado(conteo, totalAnexos),
    confirmados: sistemas.reduce((n, s) => n + s.confirmados, 0),
    cupos: sistemas.reduce((n, s) => n + s.cupos, 0),
  };
}
