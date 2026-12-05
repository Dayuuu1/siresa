import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { GestionCatalogo, type SistemaCatalogo } from "./gestion-catalogo";

export const metadata: Metadata = { title: "Catálogo" };

export default async function CatalogoPage() {
  await requireAdmin();
  const sistemas = await prisma.sistemaAdministrativo.findMany({
    orderBy: { numero: "asc" },
    select: {
      id: true,
      numero: true,
      codigo: true,
      nombre: true,
      denominacion: true,
      enteRector: true,
      archivoFuente: true,
      unidadResponsable: true,
      dependeDe: true,
      icono: true,
      slug: true,
      enlaceFormato: true,
      activo: true,
      anexos: {
        orderBy: { orden: "asc" },
        select: {
          id: true,
          numero: true,
          titulo: true,
          informacion: true,
          fuente: true,
          baseNormativa: true,
          enteRector: true,
          unidadResponsable: true,
          unidadesAportan: true,
          criterioAsignacion: true,
          cuposReferencia: true,
        },
      },
    },
  });

  return <GestionCatalogo sistemas={sistemas satisfies SistemaCatalogo[]} />;
}
