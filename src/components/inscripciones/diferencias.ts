import type { DatosIntegrante, DiferenciaDato } from "./tipos";

const CAMPOS: [keyof Omit<DatosIntegrante, "id" | "dni">, string][] = [
  ["nombres", "Nombres"],
  ["apellidos", "Apellidos"],
  ["celular", "Celular"],
  ["correo", "Correo"],
  ["cargo", "Cargo"],
  ["unidadOrganica", "Unidad orgánica"],
];

/**
 * Compara lo enviado en el formulario público (datosEnviados) con los datos vigentes del integrante.
 * Hay diferencias cuando el integrante ya estaba confirmado y sus datos no se sobrescribieron.
 */
export function diferenciasDatos(datosEnviados: unknown, actual: DatosIntegrante): DiferenciaDato[] {
  if (!datosEnviados || typeof datosEnviados !== "object" || Array.isArray(datosEnviados)) return [];
  const enviados = datosEnviados as Record<string, unknown>;
  const salida: DiferenciaDato[] = [];
  for (const [campo, etiqueta] of CAMPOS) {
    if (!(campo in enviados)) continue;
    const e = String(enviados[campo] ?? "").trim();
    const a = String(actual[campo] ?? "").trim();
    if (e !== a) salida.push({ campo: etiqueta, enviado: e || "—", actual: a || "—" });
  }
  return salida;
}
