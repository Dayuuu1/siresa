/**
 * Limitador de envíos en memoria (por proceso): máx. 100 envíos por IP cada 10 minutos.
 * Suficiente para un formulario institucional; con varias instancias, usar Redis u otro almacén.
 */
const VENTANA_MS = 10 * 60 * 1000;
const MAXIMO = 100;

const globalLimitador = globalThis as unknown as { limitadorInscripcion?: Map<string, number[]> };
const registros = (globalLimitador.limitadorInscripcion ??= new Map<string, number[]>());

/** Registra un envío y devuelve false si la IP superó el límite. */
export function permitirEnvio(clave: string): boolean {
  const ahora = Date.now();
  const recientes = (registros.get(clave) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= MAXIMO) {
    registros.set(clave, recientes);
    return false;
  }
  recientes.push(ahora);
  registros.set(clave, recientes);

  // Limpieza ocasional de IPs inactivas
  if (registros.size > 5000) {
    for (const [k, v] of registros) if (v.every((t) => ahora - t >= VENTANA_MS)) registros.delete(k);
  }
  return true;
}
