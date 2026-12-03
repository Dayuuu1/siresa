export const ZONA_HORARIA = "America/Lima";

/** Fecha de hoy en Lima, formato YYYY-MM-DD. */
export function hoyISO(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Las columnas DATE se manejan como medianoche UTC para evitar desfases de zona. */
export function fechaDesdeISO(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function isoDesdeFecha(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

export function esFechaISOValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = fechaDesdeISO(iso);
  return !Number.isNaN(d.getTime()) && isoDesdeFecha(d) === iso;
}

/** dd/mm/aaaa para columnas DATE. */
export function formatFecha(fecha: Date | string | null | undefined): string {
  if (!fecha) return "—";
  const iso = typeof fecha === "string" ? fecha.slice(0, 10) : isoDesdeFecha(fecha);
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

/** dd/mm/aaaa hh:mm en hora de Lima, para marcas de tiempo. */
export function formatFechaHora(fecha: Date | string | null | undefined): string {
  if (!fecha) return "—";
  const d = typeof fecha === "string" ? new Date(fecha) : fecha;
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(",", "");
}

/** Sufijo para nombres de archivo: 2026-12-03_1530 */
export function sufijoArchivo(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  return `${v("year")}-${v("month")}-${v("day")}_${v("hour")}${v("minute")}`;
}
