import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { etiquetaSistema } from "@/lib/dominio";
import { ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { puedeAdministrar, type Actor } from "@/lib/permisos";
import type { AnexoCatalogoInput, SistemaCatalogoInput } from "@/lib/validacion-admin";

const CAMPOS_SISTEMA = [
  "nombre",
  "denominacion",
  "enteRector",
  "archivoFuente",
  "unidadResponsable",
  "dependeDe",
  "icono",
  "activo",
] as const;

const CAMPOS_ANEXO = [
  "titulo",
  "informacion",
  "fuente",
  "baseNormativa",
  "enteRector",
  "unidadResponsable",
  "unidadesAportan",
  "criterioAsignacion",
  "cuposReferencia",
] as const;

function exigirAdmin(actor: Actor) {
  if (!puedeAdministrar(actor)) throw new ErrorPermiso("Solo el administrador edita los catálogos.");
}

/** Editar datos del sistema administrativo (hoja «Resumen»). */
export async function actualizarSistema(actor: Actor, datos: SistemaCatalogoInput) {
  exigirAdmin(actor);
  const actual = await prisma.sistemaAdministrativo.findUnique({ where: { id: datos.id } });
  if (!actual) throw new ErrorNoEncontrado("El sistema administrativo no existe.");

  const { id, ...campos } = datos;
  return prisma.$transaction(async (tx) => {
    const sistema = await tx.sistemaAdministrativo.update({ where: { id }, data: campos });
    const cambios = diferencias(actual, sistema, [...CAMPOS_SISTEMA]);
    if (cambios) {
      await registrarActividad(tx, {
        event: "updated",
        subjectType: "SistemaAdministrativo",
        subjectId: id,
        causerId: actor.id,
        description: `Editó el catálogo del sistema ${etiquetaSistema(sistema)}`,
        properties: cambios,
      });
    }
    return sistema;
  });
}

/** Editar datos descriptivos del anexo (hoja «Consolidado») y sus cupos referenciales. */
export async function actualizarAnexoCatalogo(actor: Actor, datos: AnexoCatalogoInput) {
  exigirAdmin(actor);
  const actual = await prisma.anexo.findUnique({ where: { id: datos.id } });
  if (!actual) throw new ErrorNoEncontrado("El anexo no existe.");

  const { id, ...campos } = datos;
  return prisma.$transaction(async (tx) => {
    const anexo = await tx.anexo.update({ where: { id }, data: campos });
    const cambios = diferencias(actual, anexo, [...CAMPOS_ANEXO]);
    if (cambios) {
      await registrarActividad(tx, {
        event: "updated",
        subjectType: "Anexo",
        subjectId: id,
        causerId: actor.id,
        description: `Editó el catálogo del anexo ${anexo.numero} – ${anexo.titulo}`,
        properties: cambios,
      });
    }
    return anexo;
  });
}
