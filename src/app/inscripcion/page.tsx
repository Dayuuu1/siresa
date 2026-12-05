import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRightIcon } from "@heroicons/react/20/solid";
import { BuildingOffice2Icon } from "@heroicons/react/24/outline";
import { prisma } from "@/lib/prisma";
import { rutaInscripcion } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { inscripcionDisponible, obtenerConfigInscripcion } from "@/server/services/configuracion-service";
import { AvisoCerrado, EnlaceExterno } from "./avisos";

export const metadata: Metadata = {
  title: "Inscripción de integrantes",
  description: "Registro de integrantes del equipo de Rendición de Cuentas y Transferencia – GOREMAD.",
};

/** Enlace general: la persona elige su unidad ejecutora y pasa al formulario propio de esa UE. */
export default async function InscripcionPage() {
  await connection(); // siempre por solicitud: configuración al día
  const cfg = await obtenerConfigInscripcion();
  const disponibilidad = inscripcionDisponible(cfg);
  const unidades = disponibilidad.disponible
    ? await prisma.unidadEjecutora.findMany({ where: { activo: true }, orderBy: { orden: "asc" } })
    : [];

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
      ) : unidades.length === 0 ? (
        <AvisoCerrado titulo="No hay unidades ejecutoras recibiendo inscripciones." />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
            <h2 className="text-base font-semibold text-slate-900">Elija su unidad ejecutora</h2>
            <p className="mt-1 text-[13px] text-slate-500">
              Cada unidad ejecutora elabora sus propios anexos. Inscríbase en la unidad ejecutora donde labora.
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {unidades.map((u) => (
              <li key={u.id}>
                <Link
                  href={rutaInscripcion(u.slug)}
                  className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-6"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-200 ring-inset group-hover:text-primario">
                    <BuildingOffice2Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-900 group-hover:text-primario">{u.nombreCorto}</span>
                    <span className="block truncate text-xs text-slate-500">{u.nombre}</span>
                  </span>
                  <ChevronRightIcon className="size-5 shrink-0 text-slate-300 group-hover:text-slate-400" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
