"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getUsuarioActual } from "@/lib/auth/usuario";
import { COOKIE_UNIDAD } from "@/lib/unidad";

/** Cambia la unidad ejecutora de trabajo desde el selector del menú. */
export async function cambiarUnidadAction(slug: string): Promise<boolean> {
  if (!(await getUsuarioActual())) return false;
  const unidad = await prisma.unidadEjecutora.findFirst({ where: { slug, activo: true }, select: { id: true } });
  if (!unidad) return false;
  (await cookies()).set(COOKIE_UNIDAD, String(unidad.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
  return true;
}
