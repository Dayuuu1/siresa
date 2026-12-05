"use client";

import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import type { Resultado } from "@/lib/errores";
import { clsBoton, cn, type VarianteBoton } from "./basicos";

/** Botón de envío que se deshabilita mientras la Server Action está en curso. */
export function BotonEnvio({
  children,
  pendiente = "Guardando…",
  variante = "primario",
  className,
  ...resto
}: {
  children: React.ReactNode;
  pendiente?: string;
  variante?: VarianteBoton;
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || resto.disabled} className={cn(clsBoton(variante), className)} {...resto}>
      {pending ? pendiente : children}
    </button>
  );
}

/** Etiqueta + control + mensaje de error / ayuda. */
export function Campo({
  etiqueta,
  htmlFor,
  error,
  ayuda,
  requerido,
  className,
  children,
}: {
  etiqueta: React.ReactNode;
  htmlFor?: string;
  error?: string;
  ayuda?: React.ReactNode;
  requerido?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-slate-700">
        {etiqueta}
        {requerido && (
          <span className="ml-0.5 text-primario" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs leading-5 text-red-600" role="alert">
          {error}
        </p>
      ) : (
        ayuda && <p className="mt-1.5 text-xs leading-5 text-slate-500">{ayuda}</p>
      )}
    </div>
  );
}

/** Muestra un toast según el Resultado de una Server Action. Devuelve true si fue exitoso. */
export function notificar<T>(r: Resultado<T>, exito?: string): boolean {
  if (r.ok) {
    toast.success(r.mensaje ?? exito ?? "Cambios guardados.");
    return true;
  }
  toast.error(r.error);
  return false;
}
