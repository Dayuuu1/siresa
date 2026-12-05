import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/usuario";
import { Tarjeta } from "@/components/ui/basicos";
import { GestionUsuarios, type UsuarioFila } from "./gestion-usuarios";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsuariosPage() {
  const actor = await requireAdmin();
  const [usuarios, sistemas, unidades] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ activo: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        rol: true,
        activo: true,
        ultimoAcceso: true,
        sistemas: { select: { sistemaId: true } },
        unidades: { select: { unidadId: true } },
      },
    }),
    prisma.sistemaAdministrativo.findMany({ orderBy: { numero: "asc" }, select: { id: true, numero: true, nombre: true } }),
    prisma.unidadEjecutora.findMany({ orderBy: { orden: "asc" }, select: { id: true, nombreCorto: true } }),
  ]);

  // Nunca se envía la contraseña (ni su hash) al cliente.
  const filas: UsuarioFila[] = usuarios.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    rol: u.rol,
    activo: u.activo,
    ultimoAcceso: u.ultimoAcceso,
    sistemaIds: u.sistemas.map((s) => s.sistemaId).sort((a, b) => a - b),
    unidadIds: u.unidades.map((x) => x.unidadId).sort((a, b) => a - b),
  }));

  return (
    <Tarjeta>
      <GestionUsuarios usuarios={filas} sistemas={sistemas} unidades={unidades} actorId={actor.id} />
    </Tarjeta>
  );
}
