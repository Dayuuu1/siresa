import type { RolUsuario } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/permisos";
import type { InscripcionPublicaInput } from "@/lib/validacion";
import { ejecutarSeeders } from "../prisma/seeders";

/** Vacía todas las tablas y vuelve a sembrar los datos iniciales. */
export async function reiniciarBD() {
  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tablas.map((t) => `"${t.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`,
  );
  await ejecutarSeeders(prisma);
}

export async function crearActor(rol: RolUsuario, codigosSistema: string[] = []): Promise<Actor> {
  const sistemas = await prisma.sistemaAdministrativo.findMany({ where: { codigo: { in: codigosSistema } } });
  const u = await prisma.user.create({
    data: {
      name: `Usuario ${rol}`,
      email: `${rol}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@goremad.gob.pe`,
      password: "x",
      rol,
      sistemas: { create: sistemas.map((s) => ({ sistemaId: s.id })) },
    },
  });
  return { id: u.id, rol, sistemaIds: sistemas.map((s) => s.id) };
}

export async function anexo(numero: string) {
  return prisma.anexo.findUniqueOrThrow({ where: { numero } });
}

export async function sistema(codigo: string) {
  return prisma.sistemaAdministrativo.findUniqueOrThrow({ where: { codigo } });
}

export async function persona(codigo: string) {
  return prisma.persona.findUniqueOrThrow({ where: { codigoContraloria: codigo } });
}

/** Datos válidos del formulario público (ya validados por zod). */
export async function datosInscripcion(
  numerosAnexo: string[],
  extra: Partial<InscripcionPublicaInput> = {},
): Promise<InscripcionPublicaInput> {
  const anexos = await prisma.anexo.findMany({ where: { numero: { in: numerosAnexo } } });
  return {
    dni: "45678912",
    nombres: "MARIA ELENA",
    apellidos: "QUISPE MAMANI",
    celular: "987654321",
    correo: "maria@example.com",
    cargo: "ESPECIALISTA",
    unidadOrganica: "SUB GERENCIA DE PRESUPUESTO",
    sistemaId: anexos[0].sistemaId,
    anexoIds: anexos.map((a) => a.id),
    consentimiento: true,
    ...extra,
  };
}
