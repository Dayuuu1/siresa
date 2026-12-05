"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckIcon, ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import { BadgeEstadoInscripcion, clsBoton } from "@/components/ui/basicos";
import { AccionesInscripcion } from "@/components/inscripciones/acciones-inscripcion";
import type { DatosIntegrante, DiferenciaDato, EstadoIns } from "@/components/inscripciones/tipos";
import { formatFechaHora } from "@/lib/fechas";
import { confirmarVariasAction } from "./actions";

export type FilaInscripcion = {
  id: number;
  estado: EstadoIns;
  origen: string;
  createdAt: Date;
  motivo: string | null;
  revisadoPor: string | null;
  revisadoEn: Date | null;
  puedeGestionar: boolean;
  integrante: DatosIntegrante;
  anexo: { id: number; numero: string; titulo: string };
  sistema: string;
  unidad: string;
  diferencias: DiferenciaDato[];
};

const seleccionable = (f: FilaInscripcion) => f.puedeGestionar && f.estado !== "confirmado";

export function TablaInscripciones({ filas }: { filas: FilaInscripcion[] }) {
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [pendiente, iniciar] = useTransition();

  const disponibles = useMemo(() => filas.filter(seleccionable).map((f) => f.id), [filas]);
  // Descarta ids que ya no están en la página (p. ej. tras confirmar)
  const marcadas = [...seleccion].filter((id) => disponibles.includes(id));
  const todas = disponibles.length > 0 && marcadas.length === disponibles.length;
  const hayGestion = filas.some((f) => f.puedeGestionar);

  const alternar = (id: number) =>
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const confirmarSeleccion = () =>
    iniciar(async () => {
      const r = await confirmarVariasAction(marcadas);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const { confirmadas = 0, omitidas = [] } = r.datos ?? {};
      if (confirmadas) toast.success(`Se confirmaron ${confirmadas} inscripción(es).`);
      if (omitidas.length) toast.warning(`${omitidas.length} no se pudieron confirmar: ${omitidas[0].motivo}`);
      setSeleccion(new Set());
    });

  return (
    <div>
      {hayGestion && disponibles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-3 sm:px-5">
          <p className="text-sm text-slate-600">
            {marcadas.length ? `${marcadas.length} seleccionada(s)` : "Seleccione inscripciones para confirmarlas en bloque."}
          </p>
          <button
            type="button"
            onClick={confirmarSeleccion}
            disabled={pendiente || marcadas.length === 0}
            className={clsBoton("exito", "sm")}
          >
            <CheckIcon className="size-4" aria-hidden />
            {pendiente ? "Confirmando…" : "Confirmar seleccionadas"}
          </button>
        </div>
      )}
      <div className="desplazable">
        <table className="tabla tabla-apilable">
          <thead>
            <tr>
              {hayGestion && (
                <th className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas"
                    checked={todas}
                    disabled={disponibles.length === 0}
                    onChange={() => setSeleccion(todas ? new Set() : new Set(disponibles))}
                    className="size-4"
                  />
                </th>
              )}
              <th>Fecha</th>
              <th>Apellidos y nombres</th>
              <th>Contacto</th>
              <th className="md:max-2xl:hidden">Cargo / unidad orgánica</th>
              <th>Anexo</th>
              <th>Estado</th>
              {hayGestion && <th className="columna-acciones text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                {hayGestion && (
                  <td data-label={seleccionable(f) ? "Seleccionar" : undefined} className={seleccionable(f) ? undefined : "ocultar-movil"}>
                    {seleccionable(f) && (
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar inscripción de ${f.integrante.apellidos}`}
                        checked={seleccion.has(f.id)}
                        onChange={() => alternar(f.id)}
                        className="size-4"
                      />
                    )}
                  </td>
                )}
                <td data-label="Fecha" className="whitespace-nowrap text-xs text-slate-600">
                  <div>
                    {formatFechaHora(f.createdAt)}
                    <div className="text-slate-400">{f.origen === "manual" ? "Registro manual" : "Formulario"}</div>
                  </div>
                </td>
                <td className="celda-principal min-w-48">
                  <div>
                    <Link href={`/integrantes/${f.integrante.id}`} className="font-medium text-slate-900 hover:text-primario">
                      {f.integrante.apellidos}, {f.integrante.nombres}
                    </Link>
                    <span className="block text-xs text-slate-500 tabular-nums">DNI {f.integrante.dni}</span>
                    {f.diferencias.length > 0 && <DetalleDiferencias diferencias={f.diferencias} />}
                  </div>
                </td>
                <td data-label="Contacto" className="text-xs">
                  <div>
                    <a href={`tel:${f.integrante.celular}`} className="tabular-nums text-slate-700 hover:underline">
                      {f.integrante.celular}
                    </a>
                    {f.integrante.correo && (
                      <div className="break-all text-slate-500 md:max-w-44 md:truncate md:break-normal" title={f.integrante.correo}>
                        {f.integrante.correo}
                      </div>
                    )}
                  </div>
                </td>
                <td data-label="Cargo / unidad" className="min-w-40 text-xs text-slate-600 md:max-2xl:hidden">
                  <div>
                    {f.integrante.cargo ?? "—"}
                    {f.integrante.unidadOrganica && <div className="text-slate-500">{f.integrante.unidadOrganica}</div>}
                  </div>
                </td>
                <td data-label="Anexo" className="min-w-48 text-xs">
                  <div>
                    <Link href={`/anexos/${f.anexo.id}`} className="font-medium text-slate-900 hover:text-primario">
                      {f.anexo.numero} · {f.anexo.titulo.length > 55 ? `${f.anexo.titulo.slice(0, 55)}…` : f.anexo.titulo}
                    </Link>
                    <div className="text-slate-500">
                      <span className="font-medium text-slate-600">{f.unidad}</span> · {f.sistema}
                    </div>
                  </div>
                </td>
                <td data-label="Estado" className="text-xs">
                  <div>
                  <BadgeEstadoInscripcion estado={f.estado} />
                  {f.revisadoPor && f.estado !== "pendiente" && (
                    <div className="mt-1 text-slate-500">
                      {f.revisadoPor}
                      {f.revisadoEn && <> · {formatFechaHora(f.revisadoEn)}</>}
                    </div>
                  )}
                  {f.motivo && <div className="mt-1 max-w-48 text-slate-600">Motivo: {f.motivo}</div>}
                  </div>
                </td>
                {hayGestion && (
                  <td className="celda-acciones columna-acciones">
                    <div className="flex justify-end">
                      {f.puedeGestionar ? (
                        <AccionesInscripcion
                          id={f.id}
                          estado={f.estado}
                          nombre={`${f.integrante.nombres} ${f.integrante.apellidos}`}
                          anexoNumero={f.anexo.numero}
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Sin permiso</span>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Aviso cuando los datos enviados por formulario difieren de los registrados. */
function DetalleDiferencias({ diferencias }: { diferencias: DiferenciaDato[] }) {
  return (
    <details className="mt-1 text-xs">
      <summary className="inline-flex cursor-pointer items-center gap-1 text-amber-700 hover:text-amber-900">
        <ExclamationTriangleIcon className="size-3.5" aria-hidden />
        Datos enviados difieren
      </summary>
      <dl className="mt-1 space-y-1 rounded-md bg-amber-50 p-2 ring-1 ring-amber-200">
        {diferencias.map((d) => (
          <div key={d.campo}>
            <dt className="font-medium text-amber-900">{d.campo}</dt>
            <dd className="text-slate-700">
              Enviado: <span className="font-medium">{d.enviado}</span> · Registrado: {d.actual}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
