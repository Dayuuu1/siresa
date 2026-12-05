"use client";

import { useState } from "react";
import { ChevronDownIcon, FunnelIcon } from "@heroicons/react/20/solid";
import { cn } from "./basicos";

/**
 * Filtros de un listado. En teléfonos se pliegan tras un botón «Filtros» (abiertos si hay
 * filtros aplicados) para que los datos queden a la vista; desde md siempre están visibles.
 */
export function FiltrosPlegables({
  activos,
  children,
  claseBoton,
}: {
  activos: boolean;
  children: React.ReactNode;
  claseBoton?: string;
}) {
  const [abierto, setAbierto] = useState(activos);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        className={cn("flex w-full items-center justify-between gap-2 text-sm font-medium text-slate-700 md:hidden", claseBoton)}
      >
        <span className="flex items-center gap-2">
          <FunnelIcon className="size-4 text-slate-400" aria-hidden />
          Filtros
          {activos && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">aplicados</span>}
        </span>
        <ChevronDownIcon className={cn("size-5 text-slate-400 transition-transform", abierto && "rotate-180")} aria-hidden />
      </button>
      <div className={cn(abierto ? "block" : "hidden", !claseBoton && abierto && "mt-3", "md:mt-0 md:block")}>{children}</div>
    </>
  );
}
