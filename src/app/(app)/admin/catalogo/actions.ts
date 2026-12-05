"use server";

import { ejecutarAccion, validar } from "@/lib/acciones";
import { datosFormulario } from "@/lib/validacion";
import { anexoCatalogoSchema, sistemaCatalogoSchema, unidadCatalogoSchema } from "@/lib/validacion-admin";
import { actualizarAnexoCatalogo, actualizarSistema, actualizarUnidad } from "@/server/services/catalogo-service";

export async function guardarSistema(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(sistemaCatalogoSchema, { ...datosFormulario(fd), activo: fd.get("activo") === "on" });
      await actualizarSistema(actor, datos);
    },
    { mensaje: "Sistema administrativo actualizado." },
  );
}

export async function guardarUnidad(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(unidadCatalogoSchema, { ...datosFormulario(fd), activo: fd.get("activo") === "on" });
      await actualizarUnidad(actor, datos);
    },
    { mensaje: "Unidad ejecutora actualizada." },
  );
}

export async function guardarAnexo(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(anexoCatalogoSchema, datosFormulario(fd));
      await actualizarAnexoCatalogo(actor, datos);
    },
    { mensaje: "Anexo actualizado." },
  );
}
