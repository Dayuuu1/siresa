import { headers } from "next/headers";

/**
 * Origen (protocolo + host) con el que se accede ahora, respetando un proxy inverso.
 * Sirve para armar los enlaces públicos que se copian y comparten.
 */
export async function origenPublico(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  return `${proto}://${host}`;
}
