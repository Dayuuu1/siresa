import type { Prisma } from "@prisma/client";
import type { Tx } from "./prisma";

export type EventoAuditoria =
  | "created"
  | "updated"
  | "deleted"
  | "baja"
  | "restored"
  | "login"
  | "pendiente"
  | "confirmado"
  | "rechazado"
  | "retirado";

export type EntradaAuditoria = {
  event: EventoAuditoria;
  description: string;
  subjectType?: string;
  subjectId?: number;
  causerId?: number | null;
  logName?: string;
  properties?: Record<string, unknown>;
};

/** Equivalente a activity()->log() de spatie/laravel-activitylog. */
export async function registrarActividad(db: Tx, e: EntradaAuditoria): Promise<void> {
  await db.actividad.create({
    data: {
      logName: e.logName ?? "default",
      event: e.event,
      description: e.description,
      subjectType: e.subjectType ?? null,
      subjectId: e.subjectId ?? null,
      causerId: e.causerId ?? null,
      properties: e.properties ? (serializar(e.properties) as Prisma.InputJsonValue) : undefined,
    },
  });
}

/** Convierte Date / Decimal a valores JSON. */
export function serializar(valor: unknown): unknown {
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === "object" && valor !== null && "toNumber" in valor && typeof valor.toNumber === "function") {
    return (valor as { toNumber: () => number }).toNumber();
  }
  if (Array.isArray(valor)) return valor.map(serializar);
  if (typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor as Record<string, unknown>).map(([k, v]) => [k, serializar(v)]));
  }
  return valor;
}

/** Devuelve { old, attributes } solo con los campos que cambiaron. */
export function diferencias(
  antes: Record<string, unknown>,
  despues: Record<string, unknown>,
  campos: string[],
): { old: Record<string, unknown>; attributes: Record<string, unknown> } | null {
  const old: Record<string, unknown> = {};
  const attributes: Record<string, unknown> = {};
  for (const c of campos) {
    const a = serializar(antes[c]);
    const d = serializar(despues[c]);
    if (JSON.stringify(a) !== JSON.stringify(d)) {
      old[c] = a;
      attributes[c] = d;
    }
  }
  return Object.keys(attributes).length ? { old, attributes } : null;
}
