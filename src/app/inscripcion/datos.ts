import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { etiquetaSistema } from "@/lib/dominio";
import type { SistemaFormulario } from "./formulario-inscripcion";

/** Sistemas activos con anexos para el formulario público (todos o el de un enlace propio). */
export async function cargarSistemasFormulario(where: Prisma.SistemaAdministrativoWhereInput = {}): Promise<SistemaFormulario[]> {
  const sistemas = await prisma.sistemaAdministrativo.findMany({
    where: { ...where, activo: true },
    orderBy: { numero: "asc" },
    include: {
      anexos: {
        orderBy: { orden: "asc" },
        select: {
          id: true,
          numero: true,
          titulo: true,
          unidadResponsable: true,
          inscripciones: {
            where: { estado: { in: ["pendiente", "confirmado"] } },
            select: { id: true, integranteId: true, integrante: { select: { nombres: true, apellidos: true } } },
            orderBy: { integrante: { apellidos: "asc" } },
          },
        },
      },
    },
  });

  return sistemas
    .filter((s) => s.anexos.length > 0)
    .map((s) => ({
      id: s.id,
      // Del 12 en adelante son las secciones II, III y IV (no son sistemas administrativos).
      seccion: s.numero > 11,
      etiqueta: s.numero > 11 ? s.denominacion : etiquetaSistema(s),
      unidadResponsable: s.unidadResponsable,
      enlaceFormato: s.enlaceFormato,
      // Personas distintas: quien está en varios anexos cuenta una sola vez.
      total: new Set(s.anexos.flatMap((a) => a.inscripciones.map((i) => i.integranteId))).size,
      anexos: s.anexos.map((a) => ({
        id: a.id,
        numero: a.numero,
        titulo: a.titulo,
        unidadResponsable: a.unidadResponsable,
        // Solo nombres: la página es pública, nunca enviar DNI, celular ni correo.
        registrados: a.inscripciones.map((i) => ({ id: i.id, nombre: `${i.integrante.apellidos}, ${i.integrante.nombres}` })),
      })),
    }));
}
