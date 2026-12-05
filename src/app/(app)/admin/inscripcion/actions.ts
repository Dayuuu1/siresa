"use server";

import { ejecutarAccion, validar } from "@/lib/acciones";
import { configInscripcionSchema } from "@/lib/validacion-admin";
import { guardarConfigInscripcion } from "@/server/services/configuracion-service";

export async function guardarConfiguracion(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(configInscripcionSchema, {
        abierta: fd.get("abierta") === "on",
        fechaCierre: fd.get("fechaCierre"),
        mensaje: fd.get("mensaje"),
        enlaceConsolidado: fd.get("enlaceConsolidado"),
      });
      await guardarConfigInscripcion(actor, datos);
    },
    { mensaje: "Configuración del formulario guardada." },
  );
}
