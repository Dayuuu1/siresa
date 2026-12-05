import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownTrayIcon, ChevronRightIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { requireUsuario } from "@/lib/auth/usuario";
import {
  COLOR_ESTADO_REVISION,
  ESTADOS_REVISION,
  ETIQUETA_ESTADO_REVISION,
  formatPorcentaje,
  TITULO_RCT,
} from "@/lib/dominio";
import { obtenerResumen } from "@/server/queries/resumen";
import { BarraEstados, BarraProgreso, cn, EncabezadoPagina, EnlaceBoton, Kpi, Tarjeta, TituloTarjeta } from "@/components/ui/basicos";
import { IconoSistema } from "@/components/ui/icono-sistema";

export const metadata: Metadata = { title: "Resumen" };

const ABREV: Record<string, string> = {
  pendiente: "Pend.",
  en_revision: "En rev.",
  observado: "Obs.",
  conforme: "Conf.",
  no_aplica: "N/A",
};

export default async function ResumenPage() {
  await requireUsuario();
  const { filas, totales } = await obtenerResumen();
  const revisados = totales.conteo.conforme + totales.conteo.no_aplica;

  return (
    <>
      <EncabezadoPagina
        titulo="Resumen"
        subtitulo={`${TITULO_RCT}. Avance de revisión de anexos e integrantes por sistema administrativo.`}
        acciones={
          <EnlaceBoton href="/reportes" variante="secundario">
            <ArrowDownTrayIcon className="size-4" /> Exportar
          </EnlaceBoton>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi
          etiqueta="Avance de revisión"
          valor={formatPorcentaje(totales.porcentaje)}
          detalle={`${revisados} de ${totales.anexos} anexos revisados`}
          tono={totales.porcentaje >= 100 ? "verde" : "neutro"}
        />
        <Kpi
          etiqueta="Anexos observados"
          valor={totales.conteo.observado}
          detalle={`${totales.conteo.pendiente} pendientes · ${totales.conteo.en_revision} en revisión`}
          tono={totales.conteo.observado > 0 ? "ambar" : "neutro"}
        />
        <Kpi
          etiqueta="Integrantes confirmados"
          valor={totales.integrantesUnicos}
          detalle={`${totales.cuposCubiertos} de ${totales.cupos} cupos cubiertos`}
        />
        <Kpi
          etiqueta="Por aprobar"
          valor={totales.pendientes}
          detalle={totales.pendientes > 0 ? "Revisar la bandeja →" : "Sin solicitudes pendientes"}
          tono={totales.pendientes > 0 ? "rojo" : "neutro"}
          href="/inscripciones"
        />
      </div>

      <Tarjeta className="mt-4 p-4 sm:mt-6 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[15px] font-semibold text-slate-900">Estado de revisión de los anexos</h2>
          <p className="text-[13px] text-slate-500">
            <span className="font-semibold text-slate-900 tabular-nums">{formatPorcentaje(totales.porcentaje)}</span> revisado ·{" "}
            {totales.anexos} anexos
          </p>
        </div>
        <BarraEstados conteo={totales.conteo} className="mt-4" />
      </Tarjeta>

      {totales.anexosSinIntegrantes > 0 && (
        <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-[13px] text-amber-900">
          <ExclamationTriangleIcon className="mt-px size-4.5 shrink-0 text-amber-600" aria-hidden />
          <span>
            <strong className="font-semibold">{totales.anexosSinIntegrantes}</strong> de {totales.anexos} anexos aún no tienen integrantes
            confirmados.
          </span>
        </p>
      )}

      <Tarjeta className="mt-4 overflow-hidden sm:mt-6">
        <TituloTarjeta
          titulo="Avance por sistema administrativo"
          descripcion="% revisado = (Conforme + No aplica) / N° de anexos. Abra un sistema para ver sus anexos."
        />

        {/* Teléfonos y tabletas: lista de medidores */}
        <ul className="divide-y divide-slate-100 md:hidden">
          {filas.map((f) => (
            <li key={f.id}>
              <Link href={`/sistemas/${f.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-slate-50">
                <IconoSistema icono={f.icono} className="size-5 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-slate-900">{f.etiqueta}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatPorcentaje(f.porcentaje)}</p>
                  </div>
                  <BarraProgreso valor={f.porcentaje} etiqueta={`Avance de ${f.nombre}`} className="mt-2" />
                  <p className="mt-2 text-xs text-slate-500">
                    {f.totalAnexos} {f.totalAnexos === 1 ? "anexo" : "anexos"} · {f.confirmados}/{f.cupos} integrantes
                    {f.pendientes > 0 && <span className="font-semibold text-primario"> · {f.pendientes} por aprobar</span>}
                  </p>
                </div>
                <ChevronRightIcon className="size-4 shrink-0 text-slate-300" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>

        {/* Escritorio: tabla */}
        <div className="desplazable hidden md:block">
          <table className="tabla min-w-[960px]">
            <thead>
              <tr>
                <th className="min-w-80">Sistema administrativo</th>
                <th className="text-right">Anexos</th>
                {ESTADOS_REVISION.map((e) => (
                  <th key={e} className="text-right" title={ETIQUETA_ESTADO_REVISION[e]}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn("size-1.5 rounded-full", COLOR_ESTADO_REVISION[e])} aria-hidden />
                      {ABREV[e]}
                    </span>
                  </th>
                ))}
                <th className="w-40">% revisado</th>
                <th className="text-right">Integrantes / cupos</th>
                <th className="text-right">Por aprobar</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td>
                    <Link href={`/sistemas/${f.id}`} className="group flex items-start gap-3">
                      <IconoSistema icono={f.icono} className="mt-0.5 size-5 shrink-0 text-slate-400 group-hover:text-primario" />
                      <span className="min-w-0">
                        <span className="block font-medium text-slate-900 group-hover:text-primario">{f.etiqueta}</span>
                        <span
                          className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500"
                          title={`${f.unidadResponsable}${f.dependeDe ? ` · ${f.dependeDe}` : ""}`}
                        >
                          {f.unidadResponsable}
                          {f.dependeDe && <> · {f.dependeDe}</>}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-right tabular-nums">{f.totalAnexos}</td>
                  {ESTADOS_REVISION.map((e) => (
                    <td key={e} className={cn("text-right tabular-nums", f.conteo[e] ? "font-medium text-slate-900" : "text-slate-300")}>
                      {f.conteo[e]}
                    </td>
                  ))}
                  <td>
                    <div className="flex items-center gap-3 pt-1">
                      <BarraProgreso valor={f.porcentaje} etiqueta={`Avance de ${f.nombre}`} />
                      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-700">
                        {formatPorcentaje(f.porcentaje)}
                      </span>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">
                    <span className="font-medium text-slate-900">{f.confirmados}</span>
                    <span className="text-slate-400"> / {f.cupos}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    {f.pendientes > 0 ? (
                      <Link
                        href={`/inscripciones?sistema=${f.id}`}
                        className="inline-flex min-w-6 justify-center rounded-full bg-primario px-2 py-0.5 text-xs font-semibold text-white hover:bg-primario-oscuro"
                      >
                        {f.pendientes}
                      </Link>
                    ) : (
                      <span className="text-slate-300">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium text-slate-900">
                <td>Total</td>
                <td className="text-right tabular-nums">{totales.anexos}</td>
                {ESTADOS_REVISION.map((e) => (
                  <td key={e} className="text-right tabular-nums">
                    {totales.conteo[e]}
                  </td>
                ))}
                <td>
                  <div className="flex items-center gap-3">
                    <BarraProgreso valor={totales.porcentaje} etiqueta="Avance total" />
                    <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums">{formatPorcentaje(totales.porcentaje)}</span>
                  </div>
                </td>
                <td className="text-right tabular-nums">
                  {totales.confirmados} <span className="font-normal text-slate-400">/ {totales.cupos}</span>
                </td>
                <td className="text-right tabular-nums">{totales.pendientes}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Tarjeta>
    </>
  );
}
