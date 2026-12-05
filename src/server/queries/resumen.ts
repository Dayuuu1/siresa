import type { EstadoRevision } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ESTADOS_REVISION, etiquetaSistema, nombreContraloria, porcentajeRevisado } from "@/lib/dominio";

export type ConteoEstados = Record<EstadoRevision, number>;

const conteoVacio = (): ConteoEstados =>
  Object.fromEntries(ESTADOS_REVISION.map((e) => [e, 0])) as ConteoEstados;

/** Hoja «Resumen»: por sistema, conteo por estado de revisión, % revisado, integrantes y cupos. */
export async function obtenerResumen() {
  const [sistemas, pendientesPorAnexo, integrantesUnicos] = await Promise.all([
    prisma.sistemaAdministrativo.findMany({
      where: { activo: true },
      orderBy: { numero: "asc" },
      include: {
        anexos: {
          orderBy: { orden: "asc" },
          select: {
            id: true,
            numero: true,
            estadoRevision: true,
            cuposReferencia: true,
            _count: { select: { inscripciones: { where: { estado: "confirmado" } } } },
          },
        },
        responsables: {
          where: { fechaFin: null },
          include: { persona: true },
          orderBy: [{ rol: "asc" }, { fechaInicio: "asc" }],
        },
      },
    }),
    prisma.inscripcion.groupBy({ by: ["anexoId"], where: { estado: "pendiente" }, _count: true }),
    // Solo sistemas activos: los que salieron del consolidado no cuentan en el resumen
    prisma.inscripcion.findMany({
      where: { estado: "confirmado", anexo: { sistema: { activo: true } } },
      distinct: ["integranteId"],
      select: { integranteId: true },
    }),
  ]);

  const pendientes = new Map(pendientesPorAnexo.map((p) => [p.anexoId, p._count]));

  const filas = sistemas.map((s) => {
    const conteo = conteoVacio();
    let cupos = 0;
    let confirmados = 0;
    let pendientesSistema = 0;
    for (const a of s.anexos) {
      conteo[a.estadoRevision]++;
      cupos += a.cuposReferencia;
      // Cupos cubiertos: cada anexo aporta como máximo sus cupos referenciales
      confirmados += a._count.inscripciones;
      pendientesSistema += pendientes.get(a.id) ?? 0;
    }
    const cuposCubiertos = s.anexos.reduce((acc, a) => acc + Math.min(a._count.inscripciones, a.cuposReferencia), 0);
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
      anexosSinIntegrantes: s.anexos.filter((a) => a._count.inscripciones === 0).length,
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
