"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { registrarActividad } from "@/lib/auditoria";
import { COOKIE_SESION, firmarSesion, opcionesCookie } from "@/lib/auth/session";

export type EstadoLogin = { error?: string; email?: string };

/** Solo rutas internas para evitar redirecciones abiertas. */
function destinoSeguro(next: FormDataEntryValue | null): string {
  const v = typeof next === "string" ? next : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/login") ? v : "/";
}

export async function iniciarSesion(_previo: EstadoLogin, fd: FormData): Promise<EstadoLogin> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { error: "Ingrese su correo y contraseña.", email };

  const usuario = await prisma.user.findUnique({ where: { email } });
  // Comparación siempre (aunque no exista) para no revelar qué correos existen por tiempo de respuesta.
  const valido = await bcrypt.compare(password, usuario?.password ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!usuario || !valido || !usuario.activo) {
    return { error: "Credenciales incorrectas o usuario inactivo.", email };
  }

  const token = await firmarSesion(usuario.id);
  (await cookies()).set(COOKIE_SESION, token, opcionesCookie());
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: usuario.id }, data: { ultimoAcceso: new Date() } });
    await registrarActividad(tx, {
      event: "login",
      logName: "auth",
      subjectType: "User",
      subjectId: usuario.id,
      causerId: usuario.id,
      description: `Inicio de sesión de ${usuario.email}`,
    });
  });
  redirect(destinoSeguro(fd.get("next")));
}

export async function cerrarSesion() {
  (await cookies()).delete(COOKIE_SESION);
  redirect("/login");
}
