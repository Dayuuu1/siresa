import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { etiquetaSistema, rutaInscripcion } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { puedeAdministrar, type Actor } from "@/lib/permisos";
import type { AnexoCatalogoInput, SistemaCatalogoInput, UnidadCatalogoInput } from "@/lib/validacion-admin";

const CAMPOS_SISTEMA = [
  "nombre",
  "denominacion",
  "enteRector",
  "archivoFuente",
  "unidadResponsable",
  "dependeDe",
  "icono",
  "enlaceFormato",
  "activo",
] as const;

const CAMPOS_UNIDAD = ["nombre", "nombreCorto", "codigo", "slug", "titular", "cargoTitular", "activo"] as const;

const errorSlugDuplicado = (slug: string) =>
  new ErrorNegocio(`El enlace ${rutaInscripcion(slug)} ya lo usa otra unidad ejecutora. Elija otro.`, "SLUG_DUPLICADO");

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

/** Editar una unidad ejecutora: nombre, código, titular, enlace de inscripción y si está activa. */
export async function actualizarUnidad(actor: Actor, datos: UnidadCatalogoInput) {
  exigirAdmin(actor);
  const actual = await prisma.unidadEjecutora.findUnique({ where: { id: datos.id } });
  if (!actual) throw new ErrorNoEncontrado("La unidad ejecutora no existe.");

  const { id, ...campos } = datos;
  if (await prisma.unidadEjecutora.findFirst({ where: { slug: campos.slug, id: { not: id } }, select: { id: true } })) {
    throw errorSlugDuplicado(campos.slug);
  }
  if (!campos.activo && actual.activo && (await prisma.unidadEjecutora.count({ where: { activo: true, id: { not: id } } })) === 0) {
    throw new ErrorNegocio("Debe quedar al menos una unidad ejecutora activa.", "ULTIMA_UNIDAD");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const unidad = await tx.unidadEjecutora.update({ where: { id }, data: campos });
      const cambios = diferencias(actual, unidad, [...CAMPOS_UNIDAD]);
      if (cambios) {
        await registrarActividad(tx, {
          event: "updated",
          subjectType: "UnidadEjecutora",
          subjectId: id,
          causerId: actor.id,
          description: `Editó la unidad ejecutora ${unidad.nombreCorto}`,
          properties: cambios,
        });
      }
      return unidad;
    });
  } catch (e) {
    // Otro administrador tomó el mismo enlace entre la verificación y el guardado
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw errorSlugDuplicado(campos.slug);
    throw e;
  }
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
