"use client";

import { useState, useTransition } from "react";
import { PencilSquareIcon, TrashIcon } from "@heroicons/react/20/solid";
import { clsBoton } from "@/components/ui/basicos";
import { notificar } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import { CamposIntegrante } from "@/components/inscripciones/campos-integrante";
import type { DatosIntegrante } from "@/components/inscripciones/tipos";
import { actualizarIntegranteAction, eliminarIntegranteAction } from "@/app/(app)/inscripciones/actions";

export function AccionesIntegrante({
  integrante,
  puedeEditar,
  puedeEliminar,
  totalInscripciones,
}: {
  integrante: DatosIntegrante;
  puedeEditar: boolean;
  puedeEliminar: boolean;
  totalInscripciones: number;
}) {
  const [modal, setModal] = useState<null | "editar" | "eliminar">(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();

  if (!puedeEditar && !puedeEliminar) return null;

  const cerrar = () => {
    setErrores({});
    setModal(null);
  };

  const guardar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await actualizarIntegranteAction(integrante.id, fd);
      if (notificar(r)) cerrar();
      else if (!r.ok) setErrores(r.campos ?? {});
    });
  };

  const eliminar = () =>
    iniciar(async () => {
      // Si tiene éxito, la acción redirige al directorio.
      const r = await eliminarIntegranteAction(integrante.id);
      if (r && !r.ok) notificar(r);
    });

  return (
    <>
      {puedeEditar && (
        <button type="button" onClick={() => setModal("editar")} className={clsBoton("secundario")}>
          <PencilSquareIcon className="size-4" aria-hidden />
          Editar datos
        </button>
      )}
      {puedeEliminar && (
        <button type="button" onClick={() => setModal("eliminar")} className={clsBoton("peligro")}>
          <TrashIcon className="size-4" aria-hidden />
          Eliminar
        </button>
      )}

      <Modal abierto={modal === "editar"} onCerrar={cerrar} titulo="Editar datos del integrante" ancho="max-w-2xl">
        <form onSubmit={guardar} className="space-y-5" noValidate>
          <CamposIntegrante valores={integrante} errores={errores} prefijo="editar-int" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={cerrar} className={clsBoton("secundario")}>
              Cancelar
            </button>
            <button type="submit" disabled={pendiente} className={clsBoton("primario")}>
              {pendiente ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        abierto={modal === "eliminar"}
        onCerrar={cerrar}
        titulo="Eliminar integrante"
        descripcion="Use esta opción solo para registros erróneos o no válidos del formulario público."
      >
        <p className="text-sm text-slate-700">
          Se eliminará a <strong>{integrante.apellidos}, {integrante.nombres}</strong> (DNI {integrante.dni}) y sus{" "}
          {totalInscripciones} inscripción(es). La acción queda registrada en la auditoría y no se puede deshacer.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={cerrar} className={clsBoton("secundario")}>
            Cancelar
          </button>
          <button type="button" onClick={eliminar} disabled={pendiente} className={clsBoton("primario")}>
            {pendiente ? "Eliminando…" : "Eliminar definitivamente"}
          </button>
        </div>
      </Modal>
    </>
  );
}
