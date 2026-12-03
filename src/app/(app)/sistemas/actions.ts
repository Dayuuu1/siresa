"use server";

import { ejecutarAccion, validar } from "@/lib/acciones";
import { archivoDesdeFormData } from "@/lib/archivos";
import { nombreContraloria } from "@/lib/dominio";
import {
  bajaSchema,
  cambioRolSchema,
  datosFormulario,
  designacionSchema,
  idSchema,
  personaSchema,
  responsableSchema,
} from "@/lib/validacion";
import { crearPersona } from "@/server/services/persona-service";
import {
  actualizarDesignacion,
  asignarResponsable,
  cambiarRol,
  darDeBaja,
  eliminarResponsable,
} from "@/server/services/responsable-service";

export async function asignarResponsableAction(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(responsableSchema, datosFormulario(fd));
      const archivo = await archivoDesdeFormData(fd.get("archivo"));
      const r = await asignarResponsable(actor, { ...datos, archivo });
      return { id: r.id };
    },
    { mensaje: "Responsable asignado." },
  );
}

export async function cambiarRolAction(input: Record<string, string>) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(cambioRolSchema, input);
      await cambiarRol(actor, datos);
    },
    { mensaje: "Rol actualizado." },
  );
}

export async function darDeBajaAction(input: Record<string, string>) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(bajaSchema, input);
      await darDeBaja(actor, datos);
    },
    { mensaje: "Responsable dado de baja. Pasó al historial." },
  );
}

export async function actualizarDesignacionAction(fd: FormData) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(designacionSchema, datosFormulario(fd));
      const archivo = await archivoDesdeFormData(fd.get("archivo"));
      await actualizarDesignacion(actor, { ...datos, archivo, quitarArchivo: fd.get("quitarArchivo") === "on" });
    },
    { mensaje: "Documento de designación actualizado." },
  );
}

export async function eliminarResponsableAction(id: number) {
  return ejecutarAccion(
    async (actor) => {
      await eliminarResponsable(actor, validar(idSchema, id));
    },
    { mensaje: "Registro eliminado (queda constancia en auditoría)." },
  );
}

/** Registrar nueva persona desde el modal de asignación. */
export async function crearPersonaAction(input: Record<string, string>) {
  return ejecutarAccion(
    async (actor) => {
      const datos = validar(personaSchema, input);
      const p = await crearPersona(actor, datos);
      return { id: p.id, nombreContraloria: nombreContraloria(p), cargo: p.cargo };
    },
    { mensaje: "Persona registrada." },
  );
}
