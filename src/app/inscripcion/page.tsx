import type { Metadata } from "next";
import { connection } from "next/server";
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { prisma } from "@/lib/prisma";
import { etiquetaSistema } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { inscripcionDisponible, obtenerConfigInscripcion } from "@/server/services/configuracion-service";
import { FormularioInscripcion, type SistemaFormulario } from "./formulario-inscripcion";

const ENLACE_CONSOLIDADO =
  "https://docs.google.com/spreadsheets/d/1cXrKUULTTI9qy28Yez4l1c0S9mYTXBLi/edit?usp=drive_link&ouid=107288021903231317689&rtpof=true&sd=true";

export const metadata: Metadata = {
  title: "Inscripción de integrantes",
  description: "Registro de integrantes del equipo de Rendición de Cuentas y Transferencia – GOREMAD.",
};

export default async function InscripcionPage() {
  await connection(); // siempre por solicitud: configuración y cupos al día
  const cfg = await obtenerConfigInscripcion();
  const disponibilidad = inscripcionDisponible(cfg);

  const sistemas: SistemaFormulario[] = disponibilidad.disponible
    ? (
        await prisma.sistemaAdministrativo.findMany({
          where: { activo: true },
          orderBy: { numero: "asc" },
          include: {
            anexos: {
              orderBy: { orden: "asc" },
              select: {
                id: true,
                numero: true,
                titulo: true,
                unidadResponsable: true,
                inscripciones: {
                  where: { estado: { in: ["pendiente", "confirmado"] } },
                  select: { id: true, integranteId: true, integrante: { select: { nombres: true, apellidos: true } } },
                  orderBy: { integrante: { apellidos: "asc" } },
                },
              },
            },
          },
        })
      )
        .filter((s) => s.anexos.length > 0)
        .map((s) => ({
          id: s.id,
          // Del 12 en adelante son las secciones II, III y IV (no son sistemas administrativos).
          seccion: s.numero > 11,
          etiqueta: s.numero > 11 ? s.denominacion : etiquetaSistema(s),
          unidadResponsable: s.unidadResponsable,
          // Personas distintas: quien está en varios anexos cuenta una sola vez.
          total: new Set(s.anexos.flatMap((a) => a.inscripciones.map((i) => i.integranteId))).size,
          anexos: s.anexos.map((a) => ({
            id: a.id,
            numero: a.numero,
            titulo: a.titulo,
            unidadResponsable: a.unidadResponsable,
            // Solo nombres: la página es pública, nunca enviar DNI, celular ni correo.
            registrados: a.inscripciones.map((i) => ({ id: i.id, nombre: `${i.integrante.apellidos}, ${i.integrante.nombres}` })),
          })),
        }))
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Registro de integrantes</h1>
        <p className="mt-1 text-sm font-medium text-slate-600">
          Equipo de Rendición de Cuentas y Transferencia
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">{cfg.mensaje}</p>
        <a href={ENLACE_CONSOLIDADO} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-medium text-primario underline">
          Ver consolidado de anexos
        </a>
        {disponibilidad.disponible && cfg.fechaCierre && (
          <p className="mt-2 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            Inscripciones abiertas hasta el {formatFecha(cfg.fechaCierre)}
          </p>
        )}
      </div>

      {disponibilidad.disponible ? (
        <FormularioInscripcion sistemas={sistemas} />
      ) : (
        <section className="rounded-xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <LockClosedIcon className="mx-auto size-10 text-slate-400" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">{disponibilidad.motivo}</h2>
          <p className="mt-1 text-sm text-slate-600">Si necesita integrarse al equipo, comuníquese con la comisión de transferencia.</p>
        </section>
      )}
    </div>
  );
}
