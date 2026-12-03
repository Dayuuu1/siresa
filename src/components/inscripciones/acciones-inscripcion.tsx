"use client";

import { useState, useTransition } from "react";
import { CheckIcon, NoSymbolIcon, UserMinusIcon } from "@heroicons/react/20/solid";
import { clsBoton } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import { Modal } from "@/components/ui/modal";
import type { Resultado } from "@/lib/errores";
import {
  confirmarInscripcionAction,
  rechazarInscripcionAction,
  retirarInscripcionAction,
} from "@/app/(app)/inscripciones/actions";
import type { EstadoIns } from "./tipos";

type Props = {
  id: number;
  estado: EstadoIns;
  /** Nombre del integrante para los mensajes de confirmación */
  nombre: string;
  anexoNumero: string;
  tamano?: "sm" | "md";
};

/**
 * Botones según el estado:
 *  pendiente → Confirmar / Rechazar · confirmado → Retirar · rechazado/retirado → Confirmar
 */
export function AccionesInscripcion({ id, estado, nombre, anexoNumero, tamano = "sm" }: Props) {
  const [pendiente, iniciar] = useTransition();
  const [modal, setModal] = useState<null | "rechazar" | "retirar">(null);

  const confirmar = () =>
    iniciar(async () => {
      notificar(await confirmarInscripcionAction(id));
    });

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {estado !== "confirmado" && (
        <button type="button" onClick={confirmar} disabled={pendiente} className={clsBoton("exito", tamano)}>
          <CheckIcon className="size-4" aria-hidden />
          {estado === "pendiente" ? "Confirmar" : "Reactivar"}
        </button>
      )}
      {estado === "pendiente" && (
        <button type="button" onClick={() => setModal("rechazar")} disabled={pendiente} className={clsBoton("peligro", tamano)}>
          <NoSymbolIcon className="size-4" aria-hidden />
          Rechazar
        </button>
      )}
      {estado === "confirmado" && (
        <button type="button" onClick={() => setModal("retirar")} disabled={pendiente} className={clsBoton("peligro", tamano)}>
          <UserMinusIcon className="size-4" aria-hidden />
          Retirar
        </button>
      )}

      <ModalMotivo
        abierto={modal !== null}
        onCerrar={() => setModal(null)}
        titulo={modal === "retirar" ? "Retirar integrante" : "Rechazar inscripción"}
        descripcion={
          modal === "retirar"
            ? `${nombre} dejará de figurar como integrante del anexo ${anexoNumero}. Quedará en el historial.`
            : `Se rechazará la inscripción de ${nombre} en el anexo ${anexoNumero}.`
        }
        textoBoton={modal === "retirar" ? "Retirar" : "Rechazar"}
        onConfirmar={(motivo) => (modal === "retirar" ? retirarInscripcionAction(id, motivo) : rechazarInscripcionAction(id, motivo))}
      />
    </div>
  );
}

/** Modal que pide un motivo (mín. 5 caracteres) y ejecuta la acción. */
export function ModalMotivo({
  abierto,
  onCerrar,
  titulo,
  descripcion,
  textoBoton,
  onConfirmar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  descripcion: string;
  textoBoton: string;
  onConfirmar: (motivo: string) => Promise<Resultado<unknown>>;
}) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string>();
  const [pendiente, iniciar] = useTransition();

  const cerrar = () => {
    setMotivo("");
    setError(undefined);
    onCerrar();
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (motivo.trim().length < 5) {
      setError("Indique el motivo (mínimo 5 caracteres).");
      return;
    }
    iniciar(async () => {
      const r = await onConfirmar(motivo);
      if (notificar(r)) cerrar();
      else if (!r.ok) setError(r.error);
    });
  };

  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo={titulo} descripcion={descripcion}>
      <form onSubmit={enviar} className="space-y-4">
        <Campo etiqueta="Motivo" htmlFor="motivo-inscripcion" error={error} requerido>
          <textarea
            id="motivo-inscripcion"
            className="campo min-h-24"
            maxLength={255}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            aria-invalid={error ? true : undefined}
            autoFocus
          />
        </Campo>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={cerrar} className={clsBoton("secundario")}>
            Cancelar
          </button>
          <button type="submit" disabled={pendiente} className={clsBoton("primario")}>
            {pendiente ? "Procesando…" : textoBoton}
          </button>
        </div>
      </form>
    </Modal>
  );
}
