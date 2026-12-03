/** Violación de una regla de negocio (RN-xx) o validación: se muestra al usuario. */
export class ErrorNegocio extends Error {
  constructor(
    message: string,
    public readonly code: string = "NEGOCIO",
    public readonly datos?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ErrorNegocio";
  }
}

/** El usuario no tiene permiso (equivale a 403). */
export class ErrorPermiso extends Error {
  constructor(message = "No tiene permiso para realizar esta acción.") {
    super(message);
    this.name = "ErrorPermiso";
  }
}

export class ErrorNoEncontrado extends Error {
  constructor(message = "El registro no existe.") {
    super(message);
    this.name = "ErrorNoEncontrado";
  }
}

/** Resultado estándar de las Server Actions. */
export type Resultado<T = undefined> =
  | { ok: true; mensaje?: string; datos?: T }
  | { ok: false; error: string; code?: string; datos?: Record<string, unknown>; campos?: Record<string, string> };

export function aResultado(e: unknown): Resultado<never> {
  if (e instanceof ErrorNegocio) return { ok: false, error: e.message, code: e.code, datos: e.datos };
  if (e instanceof ErrorPermiso) return { ok: false, error: e.message, code: "PERMISO" };
  if (e instanceof ErrorNoEncontrado) return { ok: false, error: e.message, code: "NO_ENCONTRADO" };
  console.error(e);
  return { ok: false, error: "Ocurrió un error inesperado. Intente nuevamente.", code: "ERROR" };
}
