"use client";

import { useState, useTransition } from "react";
import { clsBoton } from "@/components/ui/basicos";
import { Campo, notificar } from "@/components/ui/formulario";
import type { ConfigInscripcion } from "@/server/services/configuracion-service";
import { guardarConfiguracion } from "./actions";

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

      <Campo
        etiqueta="Enlace al consolidado de anexos"
        htmlFor="cfg-consolidado"
        error={errores.enlaceConsolidado}
        ayuda="Opcional. Se muestra como «Ver consolidado de anexos» en todos los formularios (por ejemplo, el Excel V.2 en Google Drive). Si lo deja vacío no se muestra."
      >
        <input
          id="cfg-consolidado"
          name="enlaceConsolidado"
          type="url"
          inputMode="url"
          defaultValue={cfg.enlaceConsolidado ?? ""}
          placeholder="https://docs.google.com/…"
          maxLength={500}
          className="campo font-mono text-xs"
          aria-invalid={!!errores.enlaceConsolidado}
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
