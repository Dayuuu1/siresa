"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlusIcon } from "@heroicons/react/20/solid";
import { BadgeEstadoInscripcion, clsBoton, cn, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui/basicos";
import { formatFechaHora } from "@/lib/fechas";
import { AccionesInscripcion } from "./acciones-inscripcion";
import { ModalAgregarIntegrante } from "./modal-agregar-integrante";
import type { DatosIntegrante, EstadoIns } from "./tipos";

type InscripcionAnexo = {
  id: number;
  estado: EstadoIns;
  origen: string;
  createdAt: Date;
  motivo: string | null;
  integrante: DatosIntegrante;
};

/** Integrantes de un anexo: cupos referenciales, confirmados, pendientes e historial. */
export function IntegrantesAnexo({
  anexo,
  inscripciones,
  puedeGestionar,
}: {
  anexo: { id: number; numero: string; cuposReferencia: number; sistemaId: number };
  inscripciones: InscripcionAnexo[];
  puedeGestionar: boolean;
}) {
  const [agregar, setAgregar] = useState(false);
  const confirmados = inscripciones.filter((i) => i.estado === "confirmado");
  const pendientes = inscripciones.filter((i) => i.estado === "pendiente");
  const cerradas = inscripciones.filter((i) => i.estado === "rechazado" || i.estado === "retirado");
  const exceso = confirmados.length - anexo.cuposReferencia;

  return (
    <Tarjeta>
      <TituloTarjeta
        titulo="Integrantes del anexo"
        descripcion={
          <span className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums">
              <strong className="text-slate-800">{confirmados.length}</strong> de {anexo.cuposReferencia} cupos
              {" "}(referencial)
            </span>
            {exceso > 0 && (
              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-800 ring-1 ring-sky-200">
                +{exceso} sobre la referencia
              </span>
            )}
            {pendientes.length > 0 && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800 ring-1 ring-amber-200">
                {pendientes.length} pendiente{pendientes.length === 1 ? "" : "s"}
              </span>
            )}
          </span>
        }
        acciones={
          puedeGestionar && (
            <button type="button" onClick={() => setAgregar(true)} className={clsBoton("primario", "sm")}>
              <UserPlusIcon className="size-4" aria-hidden />
              Agregar integrante
            </button>
          )
        }
      />

      <Seccion titulo="Confirmados" filas={confirmados} puedeGestionar={puedeGestionar} anexoNumero={anexo.numero} vacio="Aún no hay integrantes confirmados." />
      {pendientes.length > 0 && (
        <Seccion titulo="Pendientes de revisión" filas={pendientes} puedeGestionar={puedeGestionar} anexoNumero={anexo.numero} destacado />
      )}
      {cerradas.length > 0 && (
        <details className="border-t border-slate-200">
          <summary className="cursor-pointer px-5 py-3 text-sm font-medium text-slate-600 hover:text-slate-900">
            Rechazados y retirados ({cerradas.length})
          </summary>
          <Seccion filas={cerradas} puedeGestionar={puedeGestionar} anexoNumero={anexo.numero} conMotivo />
        </details>
      )}

      {puedeGestionar && (
        <ModalAgregarIntegrante abierto={agregar} onCerrar={() => setAgregar(false)} anexoId={anexo.id} anexoNumero={anexo.numero} />
      )}
    </Tarjeta>
  );
}

function Seccion({
  titulo,
  filas,
  puedeGestionar,
  anexoNumero,
  vacio,
  destacado,
  conMotivo,
}: {
  titulo?: string;
  filas: InscripcionAnexo[];
  puedeGestionar: boolean;
  anexoNumero: string;
  vacio?: string;
  destacado?: boolean;
  conMotivo?: boolean;
}) {
  return (
    <div className={cn("border-t border-slate-200 first:border-t-0", destacado && "bg-amber-50/40")}>
      {titulo && (
        <h3 className="px-5 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {titulo} ({filas.length})
        </h3>
      )}
      {filas.length === 0 ? (
        vacio && <Vacio titulo={vacio} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabla mt-2">
            <thead>
              <tr>
                <th>DNI</th>
                <th>Apellidos y nombres</th>
                <th>Contacto</th>
                <th>Cargo / unidad</th>
                <th>Registro</th>
                {conMotivo && <th>Motivo</th>}
                {puedeGestionar && <th className="text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td className="tabular-nums">{f.integrante.dni}</td>
                  <td>
                    <Link href={`/integrantes/${f.integrante.id}`} className="font-medium text-slate-900 hover:text-primario hover:underline">
                      {f.integrante.apellidos}, {f.integrante.nombres}
                    </Link>
                    {conMotivo && (
                      <div className="mt-1">
                        <BadgeEstadoInscripcion estado={f.estado} />
                      </div>
                    )}
                  </td>
                  <td className="text-xs">
                    <a href={`tel:${f.integrante.celular}`} className="tabular-nums text-slate-700 hover:underline">
                      {f.integrante.celular}
                    </a>
                    {f.integrante.correo && <div className="text-slate-500">{f.integrante.correo}</div>}
                  </td>
                  <td className="text-xs text-slate-600">
                    {f.integrante.cargo ?? "—"}
                    {f.integrante.unidadOrganica && <div className="text-slate-500">{f.integrante.unidadOrganica}</div>}
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500">
                    {formatFechaHora(f.createdAt)}
                    <div>{f.origen === "manual" ? "Registro manual" : "Formulario"}</div>
                  </td>
                  {conMotivo && <td className="max-w-xs text-xs text-slate-600">{f.motivo ?? "—"}</td>}
                  {puedeGestionar && (
                    <td>
                      <div className="flex justify-end">
                        <AccionesInscripcion
                          id={f.id}
                          estado={f.estado}
                          nombre={`${f.integrante.nombres} ${f.integrante.apellidos}`}
                          anexoNumero={anexoNumero}
                        />
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
