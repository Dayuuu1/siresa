"use server";

import { ejecutarAccion, validar } from "@/lib/acciones";
import { ETIQUETA_ESTADO_REVISION } from "@/lib/dominio";
import { revisionSchema } from "@/lib/validacion";
import { actualizarRevision } from "@/server/services/anexo-service";

export async function guardarRevisionAction(input: Record<string, string>) {
  return ejecutarAccion(async (actor) => {
    const datos = validar(revisionSchema, input);
    const a = await actualizarRevision(actor, datos);
    return { estado: ETIQUETA_ESTADO_REVISION[a.estadoRevision] };
  }, { mensaje: "Revisión guardada." });
}
