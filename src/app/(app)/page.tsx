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
import { rutaCambiarUnidad, unidadActual } from "@/lib/unidad";
import { obtenerResumen, obtenerResumenUnidades } from "@/server/queries/resumen";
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
  const usuario = await requireUsuario();
  const unidad = await unidadActual(usuario);
  const [{ filas, totales }, ues] = await Promise.all([obtenerResumen(unidad.id), obtenerResumenUnidades()]);
  const g = ues.totales;
  const revisadosGlobal = g.conteo.conforme + g.conteo.no_aplica;

  return (
    <>
      <EncabezadoPagina
        titulo="Resumen"
        subtitulo={`${TITULO_RCT}. Avance de las ${g.unidades} unidades ejecutoras del pliego Gobierno Regional de Madre de Dios.`}
        acciones={
          <EnlaceBoton href="/reportes" variante="secundario">
            <ArrowDownTrayIcon className="size-4" /> Exportar
          </EnlaceBoton>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi
          etiqueta="Avance de revisión"
          valor={formatPorcentaje(g.porcentaje)}
          detalle={`${revisadosGlobal} de ${g.anexos} anexos (${g.unidades} UE × ${g.anexosPorUnidad})`}
          tono={g.porcentaje >= 100 ? "verde" : "neutro"}
        />
        <Kpi
          etiqueta="Anexos observados"
          valor={g.conteo.observado}
          detalle={`${g.conteo.pendiente} pendientes · ${g.conteo.en_revision} en revisión`}
          tono={g.conteo.observado > 0 ? "ambar" : "neutro"}
        />
        <Kpi etiqueta="Integrantes confirmados" valor={g.integrantes} detalle="Personas en todas las unidades ejecutoras" />
        <Kpi
          etiqueta="Por aprobar"
          valor={g.pendientes}
          detalle={g.pendientes > 0 ? "Revisar la bandeja →" : "Sin solicitudes pendientes"}
          tono={g.pendientes > 0 ? "rojo" : "neutro"}
          href="/inscripciones"
        />
      </div>

      <Tarjeta className="mt-4 overflow-hidden sm:mt-6">
        <TituloTarjeta
          titulo="Avance por unidad ejecutora"
          descripcion={`Cada unidad ejecutora elabora sus ${g.anexosPorUnidad} anexos. Elija una para ver su detalle por sistema.`}
        />
        <ul className="divide-y divide-slate-100 md:hidden">
          {ues.filas.map((u) => (
            <li key={u.id}>
              <a href={rutaCambiarUnidad(u.slug, "/")} className="flex items-center gap-3 px-4 py-3.5 active:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {u.nombreCorto}
                      {u.id === unidad.id && <span className="ml-1.5 text-xs font-normal text-primario">· seleccionada</span>}
                    </p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">{formatPorcentaje(u.porcentaje)}</p>
                  </div>
                  <BarraProgreso valor={u.porcentaje} etiqueta={`Avance de ${u.nombreCorto}`} className="mt-2" />
                  <p className="mt-2 text-xs text-slate-500">
                    {u.integrantes} integrantes · {u.anexosConIntegrantes}/{u.totalAnexos} anexos con equipo
                    {u.pendientes > 0 && <span className="font-semibold text-primario"> · {u.pendientes} por aprobar</span>}
                  </p>
                </div>
                <ChevronRightIcon className="size-4 shrink-0 text-slate-300" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <div className="desplazable hidden md:block">
          <table className="tabla min-w-[960px]">
            <thead>
              <tr>
                <th className="min-w-72">Unidad ejecutora</th>
                {ESTADOS_REVISION.map((e) => (
                  <th key={e} className="text-right" title={ETIQUETA_ESTADO_REVISION[e]}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn("size-1.5 rounded-full", COLOR_ESTADO_REVISION[e])} aria-hidden />
                      {ABREV[e]}
                    </span>
                  </th>
                ))}
                <th className="w-36">% revisado</th>
                <th className="text-right">Integrantes</th>
                <th className="text-right">Anexos con equipo</th>
                <th className="text-right">Por aprobar</th>
              </tr>
            </thead>
            <tbody>
              {ues.filas.map((u) => (
                <tr key={u.id} className={cn(u.id === unidad.id && "bg-primario-suave/40")}>
                  <td>
                    <a href={rutaCambiarUnidad(u.slug, "/")} className="group block" title="Ver el detalle de esta unidad ejecutora">
                      <span className="block font-medium text-slate-900 group-hover:text-primario">
                        {u.nombreCorto}
                        {u.id === unidad.id && <span className="ml-2 text-xs font-normal text-primario">seleccionada</span>}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {u.codigo ? `UE ${u.codigo} · ` : ""}
                        {u.nombre}
                      </span>
                    </a>
                  </td>
                  {ESTADOS_REVISION.map((e) => (
                    <td key={e} className={cn("text-right tabular-nums", u.conteo[e] ? "font-medium text-slate-900" : "text-slate-300")}>
                      {u.conteo[e]}
                    </td>
                  ))}
                  <td>
                    <div className="flex min-w-28 items-center gap-3 pt-1">
                      <BarraProgreso valor={u.porcentaje} etiqueta={`Avance de ${u.nombreCorto}`} />
                      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-700">
                        {formatPorcentaje(u.porcentaje)}
                      </span>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{u.integrantes}</td>
                  <td className="text-right tabular-nums">
                    <span className="font-medium text-slate-900">{u.anexosConIntegrantes}</span>
                    <span className="text-slate-400"> / {u.totalAnexos}</span>
                  </td>
                  <td className="text-right tabular-nums">
                    {u.pendientes > 0 ? (
                      <span className="inline-flex min-w-6 justify-center rounded-full bg-primario px-2 py-0.5 text-xs font-semibold text-white">
                        {u.pendientes}
                      </span>
                    ) : (
                      <span className="text-slate-300">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tarjeta>

      <div className="mt-8 mb-4 flex flex-wrap items-end justify-between gap-2 border-t border-slate-200 pt-6 sm:mt-10">
        <div>
          <p className="text-[13px] font-medium text-primario">Unidad ejecutora seleccionada</p>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{unidad.nombre}</h2>
          {unidad.titular && (
            <p className="mt-0.5 text-[13px] text-slate-500">
              {unidad.titular}
              {unidad.cargoTitular && ` · ${unidad.cargoTitular}`}
            </p>
          )}
        </div>
        <p className="text-xs text-slate-500">Cámbiela desde el selector del menú o la tabla de arriba.</p>
      </div>

      <Tarjeta className="p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-[15px] font-semibold text-slate-900">Estado de revisión de los anexos</h2>
          <p className="text-[13px] text-slate-500">
            <span className="font-semibold text-slate-900 tabular-nums">{formatPorcentaje(totales.porcentaje)}</span> revisado ·{" "}
            {totales.anexos} anexos · {totales.integrantesUnicos} integrantes
          </p>
        </div>
        <BarraEstados conteo={totales.conteo} className="mt-4" />
      </Tarjeta>

      {totales.anexosSinIntegrantes > 0 && (
        <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-[13px] text-amber-900">
          <ExclamationTriangleIcon className="mt-px size-4.5 shrink-0 text-amber-600" aria-hidden />
          <span>
            <strong className="font-semibold">{totales.anexosSinIntegrantes}</strong> de {totales.anexos} anexos de {unidad.nombreCorto} aún no
            tienen integrantes confirmados.
          </span>
        </p>
      )}

      <Tarjeta className="mt-4 overflow-hidden sm:mt-6">
        <TituloTarjeta
          titulo={`Avance por sistema administrativo · ${unidad.nombreCorto}`}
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
                <th className="w-36">% revisado</th>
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
                    <div className="flex min-w-28 items-center gap-3 pt-1">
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
                        href={`/inscripciones?ue=${unidad.id}&sistema=${f.id}`}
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
                  <div className="flex min-w-28 items-center gap-3">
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
