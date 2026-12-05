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
  /** Enlace al consolidado de anexos (Drive); null = no se muestra */
  enlaceConsolidado: string | null;
};

const CLAVES = {
  abierta: "inscripcion.abierta",
  fechaCierre: "inscripcion.fecha_cierre",
  mensaje: "inscripcion.mensaje",
  enlaceConsolidado: "inscripcion.enlace_consolidado",
} as const;

export const MENSAJE_INSCRIPCION_POR_DEFECTO =
  "Regístrese para integrar el equipo encargado de elaborar los anexos de Rendición de Cuentas y Transferencia " +
  "(Sección I: Sistemas Administrativos). Su inscripción será revisada y confirmada por la comisión.";

/** Enlace que el formulario mostraba antes de ser configurable (se usa mientras no se guarde otro). */
export const ENLACE_CONSOLIDADO_POR_DEFECTO =
  "https://docs.google.com/spreadsheets/d/1cXrKUULTTI9qy28Yez4l1c0S9mYTXBLi/edit?usp=drive_link&ouid=107288021903231317689&rtpof=true&sd=true";

export async function obtenerConfigInscripcion(): Promise<ConfigInscripcion> {
  const filas = await prisma.configuracion.findMany({ where: { clave: { in: Object.values(CLAVES) } } });
  const valor = (clave: string) => filas.find((f) => f.clave === clave)?.valor;
  return {
    abierta: (valor(CLAVES.abierta) ?? "true") === "true",
    fechaCierre: valor(CLAVES.fechaCierre) || null,
    mensaje: valor(CLAVES.mensaje) || MENSAJE_INSCRIPCION_POR_DEFECTO,
    // Sin registrar → enlace por defecto; guardado vacío → sin enlace
    enlaceConsolidado: (valor(CLAVES.enlaceConsolidado) ?? ENLACE_CONSOLIDADO_POR_DEFECTO) || null,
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

/** `enlaceConsolidado`: omitido = se conserva el actual; null = no se muestra. */
export async function guardarConfigInscripcion(
  actor: Actor,
  datos: Omit<ConfigInscripcion, "enlaceConsolidado"> & { enlaceConsolidado?: string | null },
) {
  if (!puedeAdministrar(actor)) throw new ErrorPermiso();
  const anterior = await obtenerConfigInscripcion();
  const cfg: ConfigInscripcion = {
    ...datos,
    enlaceConsolidado: datos.enlaceConsolidado === undefined ? anterior.enlaceConsolidado : datos.enlaceConsolidado,
  };
  await prisma.$transaction(async (tx) => {
    const pares: [string, string][] = [
      [CLAVES.abierta, String(cfg.abierta)],
      [CLAVES.fechaCierre, cfg.fechaCierre ?? ""],
      [CLAVES.mensaje, cfg.mensaje.trim() || MENSAJE_INSCRIPCION_POR_DEFECTO],
      [CLAVES.enlaceConsolidado, cfg.enlaceConsolidado ?? ""],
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
