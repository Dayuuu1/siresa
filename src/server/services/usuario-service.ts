import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { prisma, type Tx } from "@/lib/prisma";
import { diferencias, registrarActividad } from "@/lib/auditoria";
import { ETIQUETA_ROL_USUARIO } from "@/lib/dominio";
import { ErrorNegocio, ErrorNoEncontrado, ErrorPermiso } from "@/lib/errores";
import { puedeAdministrar, type Actor } from "@/lib/permisos";
import type { UsuarioInput } from "@/lib/validacion-admin";

const SUBJECT = "User";
const RONDAS_BCRYPT = 10;

function exigirAdmin(actor: Actor) {
  if (!puedeAdministrar(actor)) throw new ErrorPermiso("Solo el administrador gestiona usuarios.");
}

/** Los sistemas asignados solo aplican al rol operador; se validan contra el catálogo. */
async function sistemasValidos(datos: UsuarioInput): Promise<number[]> {
  if (datos.rol !== "operador") return [];
  const ids = [...new Set(datos.sistemaIds)].sort((a, b) => a - b);
  if (ids.length === 0) return [];
  const existentes = await prisma.sistemaAdministrativo.count({ where: { id: { in: ids } } });
  if (existentes !== ids.length) throw new ErrorNegocio("Uno o más sistemas seleccionados no existen.", "SISTEMA_INVALIDO");
  return ids;
}

/** Las unidades ejecutoras asignadas solo aplican al rol operador. */
async function unidadesValidas(datos: UsuarioInput): Promise<number[]> {
  if (datos.rol !== "operador") return [];
  const ids = [...new Set(datos.unidadIds)].sort((a, b) => a - b);
  if (ids.length === 0) return [];
  const existentes = await prisma.unidadEjecutora.count({ where: { id: { in: ids } } });
  if (existentes !== ids.length) throw new ErrorNegocio("Una o más unidades ejecutoras seleccionadas no existen.", "UNIDAD_INVALIDA");
  return ids;
}

async function validarCorreoUnico(email: string, excluirId?: number) {
  const otro = await prisma.user.findUnique({ where: { email } });
  if (otro && otro.id !== excluirId) {
    throw new ErrorNegocio(`Ya existe un usuario con el correo ${email}.`, "CORREO_DUPLICADO", { campo: "email" });
  }
}

async function adminsActivosDistintosDe(db: Tx, userId: number): Promise<number> {
  return db.user.count({ where: { rol: "administrador", activo: true, id: { not: userId } } });
}

function traducirUnico(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ErrorNegocio("El correo ya está registrado.", "CORREO_DUPLICADO");
  }
  throw e;
}

export async function crearUsuario(actor: Actor, datos: UsuarioInput) {
  exigirAdmin(actor);
  if (!datos.password || datos.password.length < 8) {
    throw new ErrorNegocio("Ingrese una contraseña (mínimo 8 caracteres).", "VALIDACION");
  }
  await validarCorreoUnico(datos.email);
  const sistemaIds = await sistemasValidos(datos);
  const unidadIds = await unidadesValidas(datos);
  const hash = await bcrypt.hash(datos.password, RONDAS_BCRYPT);

  try {
    return await prisma.$transaction(async (tx) => {
      const usuario = await tx.user.create({
        data: {
          name: datos.name,
          email: datos.email,
          password: hash,
          rol: datos.rol,
          activo: datos.activo,
          sistemas: { create: sistemaIds.map((sistemaId) => ({ sistemaId })) },
          unidades: { create: unidadIds.map((unidadId) => ({ unidadId })) },
        },
      });
      await registrarActividad(tx, {
        event: "created",
        subjectType: SUBJECT,
        subjectId: usuario.id,
        causerId: actor.id,
        description: `Creó el usuario ${usuario.email} (${ETIQUETA_ROL_USUARIO[usuario.rol]})`,
        properties: {
          attributes: { name: usuario.name, email: usuario.email, rol: usuario.rol, activo: usuario.activo, sistemaIds, unidadIds },
        },
      });
      return usuario;
    });
  } catch (e) {
    traducirUnico(e);
  }
}

export async function actualizarUsuario(actor: Actor, userId: number, datos: UsuarioInput) {
  exigirAdmin(actor);
  const actual = await prisma.user.findUnique({ where: { id: userId }, include: { sistemas: true, unidades: true } });
  if (!actual) throw new ErrorNoEncontrado("El usuario no existe.");

  if (userId === actor.id) {
    if (!datos.activo) throw new ErrorNegocio("No puede desactivar su propio usuario.", "AUTOPROTECCION");
    if (datos.rol !== "administrador") {
      throw new ErrorNegocio("No puede quitarse a sí mismo el rol de administrador.", "AUTOPROTECCION");
    }
  }
  await validarCorreoUnico(datos.email, userId);
  const sistemaIds = await sistemasValidos(datos);
  const unidadIds = await unidadesValidas(datos);
  const hash = datos.password ? await bcrypt.hash(datos.password, RONDAS_BCRYPT) : null;

  try {
    return await prisma.$transaction(async (tx) => {
      const dejaDeSerAdminActivo =
        actual.rol === "administrador" && actual.activo && (datos.rol !== "administrador" || !datos.activo);
      if (dejaDeSerAdminActivo && (await adminsActivosDistintosDe(tx, userId)) === 0) {
        throw new ErrorNegocio("Debe quedar al menos un administrador activo en el sistema.", "ULTIMO_ADMIN");
      }

      const usuario = await tx.user.update({
        where: { id: userId },
        data: {
          name: datos.name,
          email: datos.email,
          rol: datos.rol,
          activo: datos.activo,
          ...(hash ? { password: hash } : {}),
        },
      });
      await tx.userSistema.deleteMany({ where: { userId } });
      if (sistemaIds.length) {
        await tx.userSistema.createMany({ data: sistemaIds.map((sistemaId) => ({ userId, sistemaId })) });
      }
      await tx.userUnidad.deleteMany({ where: { userId } });
      if (unidadIds.length) {
        await tx.userUnidad.createMany({ data: unidadIds.map((unidadId) => ({ userId, unidadId })) });
      }

      const antes = {
        name: actual.name,
        email: actual.email,
        rol: actual.rol,
        activo: actual.activo,
        sistemaIds: actual.sistemas.map((s) => s.sistemaId).sort((a, b) => a - b),
        unidadIds: actual.unidades.map((u) => u.unidadId).sort((a, b) => a - b),
      };
      const despues = { name: usuario.name, email: usuario.email, rol: usuario.rol, activo: usuario.activo, sistemaIds, unidadIds };
      const cambios = diferencias(antes, despues, ["name", "email", "rol", "activo", "sistemaIds", "unidadIds"]);
      if (cambios || hash) {
        await registrarActividad(tx, {
          event: "updated",
          subjectType: SUBJECT,
          subjectId: userId,
          causerId: actor.id,
          description: `Actualizó el usuario ${usuario.email}${hash ? " (contraseña restablecida)" : ""}`,
          // Nunca se registra la contraseña ni su hash: solo el indicador.
          properties: {
            old: cambios?.old ?? {},
            attributes: { ...(cambios?.attributes ?? {}), ...(hash ? { contrasenaRestablecida: true } : {}) },
          },
        });
      }
      return usuario;
    });
  } catch (e) {
    traducirUnico(e);
  }
}
