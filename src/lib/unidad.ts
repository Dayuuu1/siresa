import { cache } from "react";
import { cookies } from "next/headers";
import type { UnidadEjecutora } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/permisos";

/** Cookie con la unidad ejecutora elegida en el selector del menú. */
export const COOKIE_UNIDAD = "siresa_ue";

export const unidadesActivas = cache(() =>
  prisma.unidadEjecutora.findMany({ where: { activo: true }, orderBy: { orden: "asc" } }),
);

/**
 * Unidad ejecutora de trabajo: la elegida en el selector; si no hay, la primera que gestiona el
 * operador; si no, la primera (Sede Central). Las páginas muestran los datos de esta UE.
 */
export const unidadActual = cache(async (actor?: Actor): Promise<UnidadEjecutora> => {
  const lista = await unidadesActivas();
  if (lista.length === 0) throw new Error("No hay unidades ejecutoras activas. Active al menos una en Administración → Catálogo.");
  const id = Number((await cookies()).get(COOKIE_UNIDAD)?.value);
  return lista.find((u) => u.id === id) ?? lista.find((u) => actor?.unidadIds.includes(u.id)) ?? lista[0];
});

/** Ruta que cambia la UE de trabajo y vuelve a la página indicada. */
export function rutaCambiarUnidad(slug: string, volver: string): string {
  return `/ue/${slug}?volver=${encodeURIComponent(volver)}`;
}
