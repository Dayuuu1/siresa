"use server";

import { ejecutarAccion, validar } from "@/lib/acciones";
import { datosFormulario } from "@/lib/validacion";
import { usuarioSchema } from "@/lib/validacion-admin";
import { actualizarUsuario, crearUsuario } from "@/server/services/usuario-service";

export async function guardarUsuario(fd: FormData) {
  return ejecutarAccion(async (actor) => {
    const datos = validar(usuarioSchema, {
      ...datosFormulario(fd),
      sistemaIds: fd.getAll("sistemaIds").filter((v) => typeof v === "string"),
      unidadIds: fd.getAll("unidadIds").filter((v) => typeof v === "string"),
      activo: fd.get("activo") === "on",
    });
    if (datos.id) {
      await actualizarUsuario(actor, datos.id, datos);
      return "Usuario actualizado.";
    }
    await crearUsuario(actor, datos);
    return "Usuario creado.";
  });
}
