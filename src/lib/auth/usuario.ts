import { cache } from "react";
import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import type { RolUsuario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { esAdmin, type Actor } from "@/lib/permisos";
import { COOKIE_SESION, verificarSesion } from "./session";

export type UsuarioSesion = Actor & { name: string; email: string; rol: RolUsuario };

/** Usuario autenticado (validado contra la BD en cada solicitud: activo, rol y sedes vigentes). */
export const getUsuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  const sesion = await verificarSesion(token);
  if (!sesion) return null;
  const u = await prisma.user.findUnique({
    where: { id: sesion.userId },
    include: { sistemas: { select: { sistemaId: true } }, unidades: { select: { unidadId: true } } },
  });
  if (!u || !u.activo) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    rol: u.rol,
    sistemaIds: u.sistemas.map((x) => x.sistemaId),
    unidadIds: u.unidades.map((x) => x.unidadId),
  };
});

/** Para páginas y Server Actions: redirige a /login si no hay sesión. */
export async function requireUsuario(): Promise<UsuarioSesion> {
  const u = await getUsuarioActual();
  if (!u) redirect("/login");
  return u;
}

/** Para páginas de administración: 403 si no es administrador. */
export async function requireAdmin(): Promise<UsuarioSesion> {
  const u = await requireUsuario();
  if (!esAdmin(u)) forbidden();
  return u;
}
