import type { Metadata } from "next";
import { connection } from "next/server";
import { formatFecha } from "@/lib/fechas";
import { inscripcionDisponible, obtenerConfigInscripcion } from "@/server/services/configuracion-service";
import { AvisoCerrado, EnlaceExterno } from "./avisos";
import { cargarSistemasFormulario } from "./datos";
import { FormularioInscripcion } from "./formulario-inscripcion";

export const metadata: Metadata = {
  title: "Inscripción de integrantes",
  description: "Registro de integrantes del equipo de Rendición de Cuentas y Transferencia – GOREMAD.",
};

/** Formulario general: muestra todos los sistemas activos (cada sistema tiene además su enlace propio). */
export default async function InscripcionPage() {
  await connection(); // siempre por solicitud: configuración y cupos al día
  const cfg = await obtenerConfigInscripcion();
  const disponibilidad = inscripcionDisponible(cfg);
  const sistemas = disponibilidad.disponible ? await cargarSistemasFormulario() : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Registro de integrantes</h1>
        <p className="mt-1 text-sm font-medium text-slate-600">Equipo de Rendición de Cuentas y Transferencia</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{cfg.mensaje}</p>
        {cfg.enlaceConsolidado && (
          <p className="mt-2">
            <EnlaceExterno href={cfg.enlaceConsolidado}>Ver consolidado de anexos</EnlaceExterno>
          </p>
        )}
        {disponibilidad.disponible && cfg.fechaCierre && (
          <p className="mt-2 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            Inscripciones abiertas hasta el {formatFecha(cfg.fechaCierre)}
          </p>
        )}
      </div>

      {!disponibilidad.disponible ? (
        <AvisoCerrado titulo={disponibilidad.motivo!} />
      ) : sistemas.length === 0 ? (
        <AvisoCerrado titulo="No hay sistemas administrativos recibiendo inscripciones." />
      ) : (
        <FormularioInscripcion sistemas={sistemas} />
      )}
    </div>
  );
}
