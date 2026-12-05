"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlusIcon } from "@heroicons/react/20/solid";
import { BadgeEstadoInscripcion, Chip, clsBoton, cn, Tarjeta, TituloTarjeta, Vacio } from "@/components/ui/basicos";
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
  anexo: { id: number; numero: string; cuposReferencia: number; sistemaId: number; unidadId: number; unidadNombre: string };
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
        titulo={`Integrantes del anexo · ${anexo.unidadNombre}`}
        descripcion={
          <span className="flex flex-wrap items-center gap-2">
            <span className="tabular-nums">
              <strong className="text-slate-800">{confirmados.length}</strong> de {anexo.cuposReferencia} cupos
              {" "}(referencial)
            </span>
            {exceso > 0 && (
              <Chip tono="info">+{exceso} sobre la referencia</Chip>
            )}
            {pendientes.length > 0 && (
              <Chip tono="alerta">
                {pendientes.length} pendiente{pendientes.length === 1 ? "" : "s"}
              </Chip>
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
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-600 hover:text-slate-900 sm:px-5">
            Rechazados y retirados ({cerradas.length})
          </summary>
          <Seccion filas={cerradas} puedeGestionar={puedeGestionar} anexoNumero={anexo.numero} conMotivo />
        </details>
      )}

      {puedeGestionar && (
        <ModalAgregarIntegrante
          abierto={agregar}
          onCerrar={() => setAgregar(false)}
          anexoId={anexo.id}
          unidadId={anexo.unidadId}
          anexoNumero={anexo.numero}
        />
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
    <div className={cn("border-t border-slate-200 first:border-t-0", destacado && "bg-amber-50/30")}>
      {titulo && (
        <h3 className="flex items-center gap-2 px-4 pt-4 pb-1 text-[13px] font-medium text-slate-700 sm:px-5">
          {destacado && <span className="size-1.5 rounded-full bg-estado-espera" aria-hidden />}
          {titulo} <span className="text-slate-400 tabular-nums">{filas.length}</span>
        </h3>
      )}
      {filas.length === 0 ? (
        vacio && <Vacio titulo={vacio} />
      ) : (
        <div className="desplazable">
          <table className="tabla tabla-apilable mt-2">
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
                  <td data-label="DNI" className="ocultar-movil tabular-nums">
                    {f.integrante.dni}
                  </td>
                  <td className="celda-principal">
                    <Link href={`/integrantes/${f.integrante.id}`} className="font-medium text-slate-900 hover:text-primario hover:underline">
                      {f.integrante.apellidos}, {f.integrante.nombres}
                    </Link>
                    <span className="block text-xs text-slate-500 tabular-nums md:hidden">DNI {f.integrante.dni}</span>
                    {conMotivo && (
                      <div className="mt-1">
                        <BadgeEstadoInscripcion estado={f.estado} />
                      </div>
                    )}
                  </td>
                  <td data-label="Contacto" className="text-xs">
                    <span>
                    <a href={`tel:${f.integrante.celular}`} className="tabular-nums text-slate-700 hover:underline">
                      {f.integrante.celular}
                    </a>
                    {f.integrante.correo && <span className="block break-all text-slate-500">{f.integrante.correo}</span>}
                    </span>
                  </td>
                  <td data-label="Cargo / unidad" className="text-xs text-slate-600">
                    <span>
                      {f.integrante.cargo ?? "—"}
                      {f.integrante.unidadOrganica && <span className="block text-slate-500">{f.integrante.unidadOrganica}</span>}
                    </span>
                  </td>
                  <td data-label="Registro" className="whitespace-nowrap text-xs text-slate-500">
                    <span>
                      {formatFechaHora(f.createdAt)}
                      <span className="block">{f.origen === "manual" ? "Registro manual" : "Formulario"}</span>
                    </span>
                  </td>
                  {conMotivo && (
                    <td data-label="Motivo" className="max-w-xs text-xs text-slate-600">
                      {f.motivo ?? "—"}
                    </td>
                  )}
                  {puedeGestionar && (
                    <td className="celda-acciones">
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
