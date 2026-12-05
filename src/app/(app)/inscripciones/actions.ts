"use server";

import { redirect } from "next/navigation";
import { ejecutarAccion, validar } from "@/lib/acciones";
import { ErrorNegocio, type Resultado } from "@/lib/errores";
import { datosFormulario, idSchema, integranteSchema, motivoSchema } from "@/lib/validacion";
import {
  confirmarInscripcion,
  confirmarVarias,
  inscribirManual,
  rechazarInscripcion,
  retirarInscripcion,
} from "@/server/services/inscripcion-service";
import { actualizarIntegrante, eliminarIntegrante } from "@/server/services/integrante-service";

export async function confirmarInscripcionAction(id: number): Promise<Resultado<void>> {
  return ejecutarAccion(
    async (actor) => {
      await confirmarInscripcion(actor, validar(idSchema, id));
    },
    { mensaje: "Inscripción confirmada." },
  );
}

export async function rechazarInscripcionAction(id: number, motivo: string): Promise<Resultado<void>> {
  return ejecutarAccion(
    async (actor) => {
      await rechazarInscripcion(actor, validar(idSchema, id), validar(motivoSchema(5), motivo));
    },
    { mensaje: "Inscripción rechazada." },
  );
}

export async function retirarInscripcionAction(id: number, motivo: string): Promise<Resultado<void>> {
  return ejecutarAccion(
    async (actor) => {
      await retirarInscripcion(actor, validar(idSchema, id), validar(motivoSchema(5), motivo));
    },
    { mensaje: "Integrante retirado del anexo." },
  );
}

export async function confirmarVariasAction(
  ids: number[],
): Promise<Resultado<{ confirmadas: number; omitidas: { id: number; motivo: string }[] }>> {
  return ejecutarAccion(async (actor) => {
    const lista = (Array.isArray(ids) ? ids : []).map((id) => validar(idSchema, id));
    if (lista.length === 0) throw new ErrorNegocio("Seleccione al menos una inscripción.", "SIN_SELECCION");
    return confirmarVarias(actor, lista);
  });
}

/** Registro directo desde la comisión: queda confirmado. */
export async function inscribirManualAction(fd: FormData): Promise<Resultado<void>> {
  return ejecutarAccion(
    async (actor) => {
      const integrante = validar(integranteSchema, datosFormulario(fd));
      const anexoId = validar(idSchema, fd.get("anexoId"));
      const unidadId = validar(idSchema, fd.get("unidadId"));
      await inscribirManual(actor, { integrante, anexoId, unidadId });
    },
    { mensaje: "Integrante registrado y confirmado en el anexo." },
  );
}

export async function actualizarIntegranteAction(id: number, fd: FormData): Promise<Resultado<void>> {
  return ejecutarAccion(
    async (actor) => {
      await actualizarIntegrante(actor, validar(idSchema, id), validar(integranteSchema, datosFormulario(fd)));
    },
    { mensaje: "Datos del integrante actualizados." },
  );
}

/** Si tiene éxito redirige al directorio (la página de detalle deja de existir). */
export async function eliminarIntegranteAction(id: number): Promise<Resultado<void>> {
  const r = await ejecutarAccion(
    async (actor) => {
      await eliminarIntegrante(actor, validar(idSchema, id));
    },
    { mensaje: "Integrante eliminado." },
  );
  if (r.ok) redirect("/integrantes?eliminado=1");
  return r;
}
