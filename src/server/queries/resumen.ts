import type { EstadoRevision } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ESTADOS_REVISION, etiquetaSistema, nombreContraloria, porcentajeRevisado } from "@/lib/dominio";
import { unidadesActivas } from "@/lib/unidad";
import { estadoDe, revisionesDeUnidad } from "@/server/services/anexo-service";

export type ConteoEstados = Record<EstadoRevision, number>;

const conteoVacio = (): ConteoEstados =>
  Object.fromEntries(ESTADOS_REVISION.map((e) => [e, 0])) as ConteoEstados;

const porAnexo = (filas: { anexoId: number; _count: number }[]) => new Map(filas.map((f) => [f.anexoId, f._count]));

/**
 * Hoja «Resumen» de una unidad ejecutora: por sistema, conteo por estado de revisión, % revisado,
 * integrantes y cupos. Solo sistemas activos (los que salieron del consolidado no cuentan).
 */
export async function obtenerResumen(unidadId: number) {
  const [sistemas, revisiones, confirmadosPorAnexo, pendientesPorAnexo, integrantesUnicos] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({
      where: { activo: true },
      orderBy: { numero: "asc" },
      include: {
        anexos: { orderBy: { orden: "asc" }, select: { id: true, numero: true, cuposReferencia: true } },
        responsables: {
          where: { fechaFin: null, unidadId },
          include: { persona: true },
          orderBy: [{ rol: "asc" }, { fechaInicio: "asc" }],
        },
      },
    }),
    revisionesDeUnidad(unidadId),
    prisma.inscripcion.groupBy({ by: ["anexoId"], where: { estado: "confirmado", unidadId }, _count: true }).then(porAnexo),
    prisma.inscripcion.groupBy({ by: ["anexoId"], where: { estado: "pendiente", unidadId }, _count: true }).then(porAnexo),
    prisma.inscripcion.findMany({
      where: { estado: "confirmado", unidadId, anexo: { sistema: { activo: true } } },
      distinct: ["integranteId"],
      select: { integranteId: true },
    }),
  ]);

  const filas = sistemas.map((s) => {
    const conteo = conteoVacio();
    let cupos = 0;
    let confirmados = 0;
    let pendientesSistema = 0;
    let cuposCubiertos = 0;
    let anexosSinIntegrantes = 0;
    for (const a of s.anexos) {
      const c = confirmadosPorAnexo.get(a.id) ?? 0;
      conteo[estadoDe(revisiones, a.id)]++;
      cupos += a.cuposReferencia;
      confirmados += c;
      // Cupos cubiertos: cada anexo aporta como máximo sus cupos referenciales
      cuposCubiertos += Math.min(c, a.cuposReferencia);
      pendientesSistema += pendientesPorAnexo.get(a.id) ?? 0;
      if (c === 0) anexosSinIntegrantes++;
    }
    return {
      id: s.id,
      numero: s.numero,
      codigo: s.codigo,
      nombre: s.nombre,
      etiqueta: etiquetaSistema(s),
      denominacion: s.denominacion,
      enteRector: s.enteRector,
      unidadResponsable: s.unidadResponsable,
      dependeDe: s.dependeDe,
      icono: s.icono,
      anexos: s.anexos.map((a) => a.numero),
      totalAnexos: s.anexos.length,
      conteo,
      porcentaje: porcentajeRevisado(conteo, s.anexos.length),
      cupos,
      cuposCubiertos,
      confirmados,
      pendientes: pendientesSistema,
      anexosSinIntegrantes,
      responsables: s.responsables.map((r) => ({ id: r.id, rol: r.rol, nombre: nombreContraloria(r.persona) })),
    };
  });

  const totalConteo = conteoVacio();
  for (const f of filas) for (const e of ESTADOS_REVISION) totalConteo[e] += f.conteo[e];
  const totalAnexos = filas.reduce((a, f) => a + f.totalAnexos, 0);

  return {
    filas,
    totales: {
      anexos: totalAnexos,
      conteo: totalConteo,
      porcentaje: porcentajeRevisado(totalConteo, totalAnexos),
      cupos: filas.reduce((a, f) => a + f.cupos, 0),
      cuposCubiertos: filas.reduce((a, f) => a + f.cuposCubiertos, 0),
      confirmados: filas.reduce((a, f) => a + f.confirmados, 0),
      pendientes: filas.reduce((a, f) => a + f.pendientes, 0),
      anexosSinIntegrantes: filas.reduce((a, f) => a + f.anexosSinIntegrantes, 0),
      integrantesUnicos: integrantesUnicos.length,
    },
  };
}
export type Resumen = Awaited<ReturnType<typeof obtenerResumen>>;

/** Avance de todas las unidades ejecutoras activas (25 anexos cada una), para compararlas. */
export async function obtenerResumenUnidades() {
  const activo = { sistema: { activo: true } };
  const [unidades, anexos, revisiones, integrantesPorUnidad, integrantesGlobal, pendientes, anexosConIntegrantes] = await Promise.all([
    unidadesActivas(),
    prisma.anexo.findMany({ where: activo, select: { id: true } }),
    prisma.revisionAnexo.findMany({ where: { anexo: activo }, select: { unidadId: true, estadoRevision: true } }),
    prisma.inscripcion.findMany({
      where: { estado: "confirmado", anexo: activo },
      distinct: ["unidadId", "integranteId"],
      select: { unidadId: true },
    }),
    prisma.inscripcion.findMany({ where: { estado: "confirmado", anexo: activo }, distinct: ["integranteId"], select: { integranteId: true } }),
    prisma.inscripcion.groupBy({ by: ["unidadId"], where: { estado: "pendiente", anexo: activo }, _count: true }),
    prisma.inscripcion.findMany({
      where: { estado: "confirmado", anexo: activo },
      distinct: ["unidadId", "anexoId"],
      select: { unidadId: true },
    }),
  ]);

  const totalAnexos = anexos.length;
  const contar = (lista: { unidadId: number }[], id: number) => lista.reduce((n, x) => n + (x.unidadId === id ? 1 : 0), 0);

  const filas = unidades.map((u) => {
    const conteo = conteoVacio();
    let registradas = 0;
    for (const r of revisiones) {
      if (r.unidadId !== u.id) continue;
      conteo[r.estadoRevision]++;
      registradas++;
    }
    // Los anexos sin registro de revisión están pendientes
    conteo.pendiente += totalAnexos - registradas;
    return {
      id: u.id,
      slug: u.slug,
      codigo: u.codigo,
      nombre: u.nombre,
      nombreCorto: u.nombreCorto,
      titular: u.titular,
      cargoTitular: u.cargoTitular,
      conteo,
      totalAnexos,
      porcentaje: porcentajeRevisado(conteo, totalAnexos),
      integrantes: contar(integrantesPorUnidad, u.id),
      pendientes: pendientes.find((p) => p.unidadId === u.id)?._count ?? 0,
      anexosConIntegrantes: contar(anexosConIntegrantes, u.id),
    };
  });

  const conteo = conteoVacio();
  for (const f of filas) for (const e of ESTADOS_REVISION) conteo[e] += f.conteo[e];
  const anexosTotales = totalAnexos * filas.length;
  return {
    filas,
    totales: {
      unidades: filas.length,
      anexosPorUnidad: totalAnexos,
      anexos: anexosTotales,
      conteo,
      porcentaje: porcentajeRevisado(conteo, anexosTotales),
      integrantes: integrantesGlobal.length,
      pendientes: filas.reduce((n, f) => n + f.pendientes, 0),
      anexosSinIntegrantes: anexosTotales - filas.reduce((n, f) => n + f.anexosConIntegrantes, 0),
    },
  };
}
export type ResumenUnidades = Awaited<ReturnType<typeof obtenerResumenUnidades>>;
