"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { ErrorValidacion, validar } from "@/lib/acciones";
import { ErrorNegocio } from "@/lib/errores";
import { datosFormulario, inscripcionPublicaSchema } from "@/lib/validacion";
import { registrarInscripcionPublica } from "@/server/services/inscripcion-service";
import { permitirEnvio } from "./limitador";

export type RespuestaInscripcion =
  | { ok: true; nombre: string; unidad: string; sistema: string; nuevas: string[]; reactivadas: string[]; yaRegistradas: string[] }
  | { ok: false; error: string; campos?: Record<string, string> };

async function ipCliente(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "desconocida";
}

/** Agrupa errores de elementos del arreglo (anexoIds.0) bajo "anexoIds". */
function agruparCampos(campos: Record<string, string>): Record<string, string> {
  const salida: Record<string, string> = {};
  for (const [k, v] of Object.entries(campos)) {
    const clave = k.startsWith("anexoIds") ? "anexoIds" : k;
    salida[clave] ??= v;
  }
  return salida;
}

/** Formulario público de inscripción (sin sesión). */
export async function enviarInscripcion(fd: FormData): Promise<RespuestaInscripcion> {
  const ip = await ipCliente();

  // Honeypot: los bots llenan el campo oculto. Se responde como éxito sin guardar nada.
  if (String(fd.get("sitio_web") ?? "").trim()) {
    permitirEnvio(ip);
    return { ok: true, nombre: "", unidad: "", sistema: "", nuevas: [], reactivadas: [], yaRegistradas: [] };
  }

  let datos;
  try {
    datos = validar(inscripcionPublicaSchema, {
      ...datosFormulario(fd),
      cargo: "ETTE",
      anexoIds: fd.getAll("anexoIds").map(String),
    });
  } catch (e) {
    if (e instanceof ErrorValidacion) {
      return { ok: false, error: "Revise los datos marcados en el formulario.", campos: agruparCampos(e.campos) };
    }
    throw e;
  }

  if (!permitirEnvio(ip)) {
    return { ok: false, error: "Se realizaron demasiados envíos desde su conexión. Espere unos minutos e intente nuevamente." };
  }

  try {
    const r = await registrarInscripcionPublica(datos);
    // Formulario general y enlaces propios de cada sistema (/inscripcion/[slug])
    revalidatePath("/inscripcion", "layout");
    return {
      ok: true,
      nombre: r.nombre,
      unidad: r.unidad,
      sistema: r.sistema,
      nuevas: r.nuevas,
      reactivadas: r.reactivadas,
      yaRegistradas: r.yaRegistradas,
    };
  } catch (e) {
    if (e instanceof ErrorNegocio) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "No se pudo registrar su inscripción. Intente nuevamente en unos minutos." };
  }
}
