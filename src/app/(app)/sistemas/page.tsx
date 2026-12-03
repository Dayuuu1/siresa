import type { Metadata } from "next";
import Link from "next/link";
import { requireUsuario } from "@/lib/auth/usuario";
import { formatPorcentaje } from "@/lib/dominio";
import { obtenerResumen } from "@/server/queries/resumen";
import { BadgeRol, BarraProgreso, EncabezadoPagina } from "@/components/ui/basicos";
import { IconoSistema } from "@/components/ui/icono-sistema";

export const metadata: Metadata = { title: "Sistemas administrativos" };

export default async function SistemasPage() {
  await requireUsuario();
  const { filas } = await obtenerResumen();

  return (
    <>
      <EncabezadoPagina
        titulo="Sistemas administrativos"
        subtitulo="Avance de revisión de anexos y responsable de cada sistema ante la Contraloría."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filas.map((f) => (
          <Link
            key={f.id}
            href={`/sistemas/${f.id}`}
            className="group flex flex-col rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-md hover:ring-primario/40 focus-visible:outline-2 focus-visible:outline-primario"
          >
            <div className="flex items-center gap-3 px-5 pt-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-primario-suave">
                <IconoSistema icono={f.icono} className="size-6 text-primario" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">Sistema {String(f.numero).padStart(2, "0")}</p>
                <h2 className="text-sm font-bold uppercase leading-snug text-slate-900 group-hover:text-primario">{f.nombre}</h2>
              </div>
            </div>
            <div className="mx-5 mt-4 h-0.5 bg-primario" aria-hidden />
            <div className="flex flex-1 flex-col px-5 py-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-lg font-bold tabular-nums text-slate-900">{formatPorcentaje(f.porcentaje)} REVISADO</p>
                <p className="text-xs text-slate-500">
                  {f.totalAnexos} anexo{f.totalAnexos === 1 ? "" : "s"}
                </p>
              </div>
              <BarraProgreso valor={f.porcentaje} className="mt-2" etiqueta={`Avance de ${f.nombre}`} />
              <p className="mt-3 text-xs text-slate-600">
                <span className="font-medium text-slate-700">Unidad responsable:</span> {f.unidadResponsable}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                <span className="font-medium text-slate-700">Integrantes:</span> {f.confirmados} confirmados de {f.cupos} cupos
                {f.pendientes > 0 && <span className="ml-1 font-semibold text-primario">· {f.pendientes} por aprobar</span>}
              </p>
              <div className="mt-3 border-t border-slate-100 pt-3">
                {f.responsables.length === 0 ? (
                  <p className="text-xs font-semibold text-primario">Sin responsable ante Contraloría</p>
                ) : (
                  <ul className="space-y-1.5">
                    {f.responsables.map((r) => (
                      <li key={r.id} className="flex items-start justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800">{r.nombre}</span>
                        <BadgeRol rol={r.rol} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
