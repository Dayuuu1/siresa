"use client";

import { useEffect, useRef } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { cn } from "./basicos";

/** Ancho máximo desde sm (clases literales para que Tailwind las genere). */
const ANCHOS: Record<string, string> = {
  "max-w-md": "sm:max-w-md",
  "max-w-lg": "sm:max-w-lg",
  "max-w-xl": "sm:max-w-xl",
  "max-w-2xl": "sm:max-w-2xl",
  "max-w-3xl": "sm:max-w-3xl",
  "max-w-4xl": "sm:max-w-4xl",
};

/**
 * Modal accesible sobre <dialog> nativo (Esc cierra, foco atrapado por el navegador).
 * En teléfonos se muestra como hoja inferior a todo el ancho; desde sm, centrado.
 */
export function Modal({
  abierto,
  onCerrar,
  titulo,
  descripcion,
  children,
  ancho = "max-w-lg",
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  children: React.ReactNode;
  ancho?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      className={cn(
        "modal mx-auto mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-white p-0 text-slate-900 shadow-2xl",
        "sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-xl",
        ANCHOS[ancho] ?? "sm:max-w-lg",
      )}
    >
      {abierto && (
        <div className="flex max-h-[92dvh] flex-col sm:max-h-[88vh]">
          <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-6">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
              {descripcion && <p className="mt-0.5 text-[13px] text-slate-500">{descripcion}</p>}
            </div>
            <button
              type="button"
              onClick={onCerrar}
              className="-mr-1.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar"
            >
              <XMarkIcon className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}
