"use client";

import { useState, useTransition } from "react";
import { ArrowTopRightOnSquareIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import { clsBoton } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import type { ConfigInscripcion } from "@/server/services/configuracion-service";
import { guardarConfiguracion } from "./actions";

export function CopiarEnlace({ enlace }: { enlace: string }) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace copiado. Compártalo con los interesados.");
    } catch {
      toast.error("No se pudo copiar automáticamente. Seleccione el enlace y cópielo manualmente.");
    }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input
        readOnly
        value={enlace}
        aria-label="Enlace público del formulario"
        className="campo font-mono text-xs sm:flex-1"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex gap-2">
        <button type="button" onClick={copiar} className={clsBoton("primario")}>
          <ClipboardDocumentIcon className="size-4" /> Copiar enlace
        </button>
        <a href={enlace} target="_blank" rel="noopener noreferrer" className={clsBoton("secundario")}>
          <ArrowTopRightOnSquareIcon className="size-4" /> Abrir
        </a>
      </div>
    </div>
  );
}

export function FormularioConfig({ cfg, porDefecto }: { cfg: ConfigInscripcion; porDefecto: string }) {
  const [abierta, setAbierta] = useState(cfg.abierta);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pendiente, iniciar] = useTransition();

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    iniciar(async () => {
      const r = await guardarConfiguracion(fd);
      if (notificar(r)) setErrores({});
      else if (!r.ok) setErrores(r.campos ?? {});
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          type="checkbox"
          name="abierta"
          checked={abierta}
          onChange={(e) => setAbierta(e.target.checked)}
          className="mt-1 accent-primario"
        />
        <span>
          <span className="block text-sm font-medium text-slate-800">Formulario abierto</span>
          <span className="block text-xs text-slate-500">
            {abierta
              ? "Cualquier persona con el enlace puede inscribirse. Las inscripciones quedan pendientes de aprobación."
              : "El formulario muestra un aviso de registro cerrado y no acepta inscripciones."}
          </span>
        </span>
      </label>

      <Campo
        etiqueta="Fecha de cierre"
        htmlFor="cfg-fecha"
        error={errores.fechaCierre}
        ayuda="Opcional. Se aceptan inscripciones hasta este día inclusive (hora de Lima)."
      >
        <input
          id="cfg-fecha"
          name="fechaCierre"
          type="date"
          defaultValue={cfg.fechaCierre ?? ""}
          className="campo sm:max-w-xs"
          aria-invalid={!!errores.fechaCierre}
        />
      </Campo>

      <Campo
        etiqueta="Mensaje de presentación"
        htmlFor="cfg-mensaje"
        error={errores.mensaje}
        ayuda="Se muestra arriba del formulario. Si lo deja vacío se usa el texto por defecto."
      >
        <textarea
          id="cfg-mensaje"
          name="mensaje"
          rows={5}
          maxLength={1000}
          defaultValue={cfg.mensaje === porDefecto ? "" : cfg.mensaje}
          placeholder={porDefecto}
          className="campo"
          aria-invalid={!!errores.mensaje}
        />
      </Campo>

      <div className="flex justify-end border-t border-slate-200 pt-4">
        <button type="submit" className={clsBoton("primario")} disabled={pendiente}>
          {pendiente ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>
    </form>
  );
}
