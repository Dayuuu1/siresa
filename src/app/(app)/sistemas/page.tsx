import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRightIcon } from "@heroicons/react/20/solid";
import { requireUsuario } from "@/lib/auth/usuario";
import { formatPorcentaje } from "@/lib/dominio";
import { unidadActual } from "@/lib/unidad";
import { obtenerResumen } from "@/server/queries/resumen";
import { BadgeRol, BarraProgreso, EncabezadoPagina } from "@/components/ui/basicos";
import { IconoSistema } from "@/components/ui/icono-sistema";

export const metadata: Metadata = { title: "Sistemas administrativos" };

export default async function SistemasPage() {
  const usuario = await requireUsuario();
  const unidad = await unidadActual(usuario);
  const { filas } = await obtenerResumen(unidad.id);

  return (
    <>
      <EncabezadoPagina
        titulo="Sistemas administrativos"
        subtitulo={`${unidad.nombre}: avance de revisión de anexos, integrantes y responsable de cada sistema ante la Contraloría.`}
      />
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
        {filas.map((f) => (
          <Link
            key={f.id}
            href={`/sistemas/${f.id}`}
            className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300 hover:shadow-sm sm:p-5"
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-50 ring-1 ring-slate-200 ring-inset">
                <IconoSistema icono={f.icono} className="size-5 text-slate-500 transition-colors group-hover:text-primario" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500">Sistema {String(f.numero).padStart(2, "0")}</p>
                <h2 className="text-[15px] leading-snug font-semibold text-slate-900">{f.nombre}</h2>
              </div>
              <ChevronRightIcon className="size-5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-400" aria-hidden />
            </div>

            <div className="mt-5 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900">
                {formatPorcentaje(f.porcentaje)} <span className="text-sm font-normal tracking-normal text-slate-500">revisado</span>
              </p>
              <p className="text-xs text-slate-500">
                {f.totalAnexos} {f.totalAnexos === 1 ? "anexo" : "anexos"}
              </p>
            </div>
            <BarraProgreso valor={f.porcentaje} className="mt-2" etiqueta={`Avance de ${f.nombre}`} />

            <dl className="mt-4 space-y-2 text-xs">
              <div>
                <dt className="text-slate-500">Unidad responsable</dt>
                <dd className="mt-0.5 line-clamp-2 text-slate-700">{f.unidadResponsable}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">Integrantes</dt>
                <dd className="text-slate-700 tabular-nums">
                  {f.confirmados} confirmados de {f.cupos} cupos
                  {f.pendientes > 0 && <span className="font-semibold text-primario"> · {f.pendientes} por aprobar</span>}
                </dd>
              </div>
            </dl>

            <div className="mt-auto pt-4">
              <div className="border-t border-slate-100 pt-3">
                {f.responsables.length === 0 ? (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <span className="size-1.5 rounded-full bg-primario" aria-hidden />
                    Sin responsable ante la Contraloría
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {f.responsables.map((r) => (
                      <li key={r.id} className="flex items-start justify-between gap-2 text-xs">
                        <span className="min-w-0 font-medium text-slate-800">{r.nombre}</span>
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
