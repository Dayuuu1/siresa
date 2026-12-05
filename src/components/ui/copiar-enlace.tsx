"use client";

import { ArrowTopRightOnSquareIcon, ClipboardDocumentIcon } from "@heroicons/react/24/outline";
import { toast } from "sonner";
import { clsBoton, cn } from "@/components/ui/basicos";

/**
 * Enlace de solo lectura con botones «Copiar» y «Abrir».
 * Se acomoda al ancho de su contenedor (no de la pantalla): en una columna angosta los
 * botones van debajo del enlace; con espacio, en la misma fila.
 */
export function CopiarEnlace({
  enlace,
  etiqueta = "Enlace público del formulario",
  compacto = false,
}: {
  enlace: string;
  etiqueta?: string;
  compacto?: boolean;
}) {
  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      toast.success("Enlace copiado. Compártalo con los interesados.");
    } catch {
      toast.error("No se pudo copiar automáticamente. Seleccione el enlace y cópielo manualmente.");
    }
  }
  const tamano = compacto ? "sm" : "md";
  return (
    <div className="@container">
      <div className="flex flex-col gap-2 @md:flex-row @md:items-center">
        <input
          readOnly
          value={enlace}
          aria-label={etiqueta}
          className={cn("campo font-mono text-xs @md:flex-1", compacto && "min-h-8 py-1.5")}
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={copiar} className={clsBoton(compacto ? "secundario" : "primario", tamano)}>
            <ClipboardDocumentIcon className="size-4" /> {compacto ? "Copiar" : "Copiar enlace"}
          </button>
          <a href={enlace} target="_blank" rel="noopener noreferrer" className={clsBoton("secundario", tamano)}>
            <ArrowTopRightOnSquareIcon className="size-4" /> Abrir
          </a>
        </div>
      </div>
    </div>
  );
}
