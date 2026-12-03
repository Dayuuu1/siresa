import { prisma } from "@/lib/prisma";
import { registrarActividad } from "@/lib/auditoria";
import { ErrorPermiso } from "@/lib/errores";
import { hoyISO } from "@/lib/fechas";
import { puedeAdministrar, type Actor } from "@/lib/permisos";

/** Parámetros del formulario público de inscripción. */
export type ConfigInscripcion = {
  abierta: boolean;
  /** YYYY-MM-DD inclusive; null = sin fecha de cierre */
  fechaCierre: string | null;
  /** Texto que se muestra arriba del formulario */
  mensaje: string;
};

const CLAVES = {
  abierta: "inscripcion.abierta",
  fechaCierre: "inscripcion.fecha_cierre",
  mensaje: "inscripcion.mensaje",
} as const;

export const MENSAJE_INSCRIPCION_POR_DEFECTO =
  "Regístrese para integrar el equipo encargado de elaborar los anexos de Rendición de Cuentas y Transferencia " +
  "(Sección I: Sistemas Administrativos). Su inscripción será revisada y confirmada por la comisión.";

export async function obtenerConfigInscripcion(): Promise<ConfigInscripcion> {
  const filas = await prisma.configuracion.findMany({ where: { clave: { in: Object.values(CLAVES) } } });
  const valor = (clave: string) => filas.find((f) => f.clave === clave)?.valor;
  return {
    abierta: (valor(CLAVES.abierta) ?? "true") === "true",
    fechaCierre: valor(CLAVES.fechaCierre) || null,
    mensaje: valor(CLAVES.mensaje) || MENSAJE_INSCRIPCION_POR_DEFECTO,
  };
}

/** ¿El formulario acepta inscripciones hoy? */
export function inscripcionDisponible(cfg: ConfigInscripcion): { disponible: boolean; motivo?: string } {
  if (!cfg.abierta) return { disponible: false, motivo: "El registro de integrantes está cerrado." };
  if (cfg.fechaCierre && hoyISO() > cfg.fechaCierre) {
    return { disponible: false, motivo: "El plazo de inscripción ha vencido." };
  }
  return { disponible: true };
}

export async function guardarConfigInscripcion(actor: Actor, cfg: ConfigInscripcion) {
  if (!puedeAdministrar(actor)) throw new ErrorPermiso();
  const anterior = await obtenerConfigInscripcion();
  await prisma.$transaction(async (tx) => {
    const pares: [string, string][] = [
      [CLAVES.abierta, String(cfg.abierta)],
      [CLAVES.fechaCierre, cfg.fechaCierre ?? ""],
      [CLAVES.mensaje, cfg.mensaje.trim() || MENSAJE_INSCRIPCION_POR_DEFECTO],
    ];
    for (const [clave, valor] of pares) {
      await tx.configuracion.upsert({ where: { clave }, update: { valor }, create: { clave, valor } });
    }
    await registrarActividad(tx, {
      event: "updated",
      subjectType: "Configuracion",
      causerId: actor.id,
      description: `Actualizó la configuración del formulario de inscripción (${cfg.abierta ? "abierto" : "cerrado"})`,
      properties: { old: anterior, attributes: cfg },
    });
  });
}
