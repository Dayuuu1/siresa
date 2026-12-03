import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { getUsuarioActual, type UsuarioSesion } from "@/lib/auth/usuario";
import { aResultado, ErrorNegocio, type Resultado } from "@/lib/errores";
import { erroresDeCampos } from "@/lib/validacion";

/** Error de validación de formulario con mensajes por campo. */
export class ErrorValidacion extends ErrorNegocio {
  constructor(public readonly campos: Record<string, string>) {
    super(Object.values(campos)[0] ?? "Revise los datos ingresados.", "VALIDACION");
  }
}

/** Valida con zod o lanza ErrorValidacion. */
export function validar<S extends z.ZodType>(schema: S, datos: unknown): z.output<S> {
  const r = schema.safeParse(datos);
  if (!r.success) throw new ErrorValidacion(erroresDeCampos(r.error));
  return r.data;
}

/**
 * Envoltorio estándar de Server Actions con sesión:
 *  - exige sesión (si expiró devuelve error en vez de lanzar)
 *  - convierte errores de negocio/permisos/validación en Resultado
 *  - revalida toda la app tras una mutación exitosa
 */
export async function ejecutarAccion<T>(
  fn: (actor: UsuarioSesion) => Promise<T>,
  opciones: { mensaje?: string } = {},
): Promise<Resultado<T>> {
  const actor = await getUsuarioActual();
  if (!actor) return { ok: false, error: "Su sesión expiró. Vuelva a ingresar.", code: "SESION" };
  try {
    const datos = await fn(actor);
    revalidatePath("/", "layout");
    return { ok: true, datos, mensaje: opciones.mensaje };
  } catch (e) {
    if (e instanceof ErrorValidacion) return { ok: false, error: e.message, code: e.code, campos: e.campos };
    return aResultado(e);
  }
}

/** Lee la paginación (?pagina=&porPagina=) con valores permitidos 10/20/50. */
export function leerPaginacion(sp: Record<string, string | string[] | undefined>, porDefecto = 20) {
  const n = (v: unknown) => Number(Array.isArray(v) ? v[0] : v);
  const porPagina = [10, 20, 50].includes(n(sp.porPagina)) ? n(sp.porPagina) : porDefecto;
  const pagina = Math.max(1, Number.isInteger(n(sp.pagina)) ? n(sp.pagina) : 1);
  return { pagina, porPagina, skip: (pagina - 1) * porPagina };
}

/** Primer valor de un searchParam como string. */
export function param(sp: Record<string, string | string[] | undefined>, clave: string): string {
  const v = sp[clave];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}
