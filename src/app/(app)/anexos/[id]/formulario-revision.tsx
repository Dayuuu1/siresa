"use client";

import { useState, useTransition } from "react";
import type { EstadoRevision } from "@prisma/client";
import { ESTADOS_REVISION, ETIQUETA_ESTADO_REVISION } from "@/lib/dominio";
import { hoyISO } from "@/lib/fechas";
import { clsBoton } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import { guardarRevisionAction } from "../actions";

/** Columnas de avance del Consolidado (amarillas en el Excel). */
export function FormularioRevision({
  anexoId,
  unidadId,
  inicial,
  sugerencias,
}: {
  anexoId: number;
  unidadId: number;
  inicial: { estadoRevision: EstadoRevision; profesionalAsignado: string; fechaRevision: string; observaciones: string };
  sugerencias: string[];
}) {
  const [pendiente, iniciar] = useTransition();
  const [estado, setEstado] = useState<EstadoRevision>(inicial.estadoRevision);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const requiereObs = estado === "observado" || estado === "no_aplica";

  const enviar = (fd: FormData) => {
    const datos = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
    iniciar(async () => {
      const r = await guardarRevisionAction({ ...datos, anexoId: String(anexoId), unidadId: String(unidadId) });
      setErrores(!r.ok ? (r.campos ?? {}) : {});
      notificar(r);
    });
  };

  return (
    <form action={enviar} className="space-y-4 px-4 py-4 sm:px-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Estado de revisión" htmlFor="estadoRevision" requerido error={errores.estadoRevision}>
          <select
            id="estadoRevision"
            name="estadoRevision"
            className="campo"
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoRevision)}
          >
            {ESTADOS_REVISION.map((e) => (
              <option key={e} value={e}>
                {ETIQUETA_ESTADO_REVISION[e]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Fecha de revisión" htmlFor="fechaRevision" error={errores.fechaRevision} ayuda="Si la deja vacía se usa la fecha de hoy al cambiar el estado.">
          <input
            id="fechaRevision"
            name="fechaRevision"
            type="date"
            className="campo"
            defaultValue={inicial.fechaRevision}
            max={hoyISO()}
          />
        </Campo>
      </div>
      <Campo etiqueta="Profesional asignado" htmlFor="profesionalAsignado" error={errores.profesionalAsignado}>
        <input
          id="profesionalAsignado"
          name="profesionalAsignado"
          className="campo"
          list="sugerencias-profesional"
          maxLength={200}
          defaultValue={inicial.profesionalAsignado}
          placeholder="Nombre del profesional que revisa el anexo"
        />
        <datalist id="sugerencias-profesional">
          {sugerencias.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </Campo>
      <Campo
        etiqueta="Observaciones"
        htmlFor="observaciones"
        requerido={requiereObs}
        error={errores.observaciones}
        ayuda={estado === "no_aplica" ? "Justifique por qué el anexo no aplica." : undefined}
      >
        <textarea
          id="observaciones"
          name="observaciones"
          className="campo"
          rows={4}
          maxLength={3000}
          defaultValue={inicial.observaciones}
          required={requiereObs}
        />
      </Campo>
      <div className="flex justify-end">
        <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar revisión"}
        </button>
      </div>
    </form>
  );
}
