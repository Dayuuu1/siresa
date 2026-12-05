"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import { cn } from "./basicos";

/** Paginación con selector «Registros por página» (10 / 20 / 50). Conserva los filtros de la URL. */
export function Paginacion({ total, pagina, porPagina }: { total: number; pagina: number; porPagina: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);

  const url = (cambios: Record<string, string | number>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(cambios)) p.set(k, String(v));
    return `${pathname}?${p.toString()}`;
  };

  const enlace = (n: number, contenido: React.ReactNode, etiqueta: string) => {
    const deshabilitado = n < 1 || n > paginas || n === pagina;
    const base = "grid size-8 place-items-center rounded-lg ring-1 ring-inset ring-slate-200";
    return deshabilitado ? (
      <span aria-label={etiqueta} aria-disabled="true" className={cn(base, "text-slate-300")}>
        {contenido}
      </span>
    ) : (
      <Link href={url({ pagina: n })} aria-label={etiqueta} className={cn(base, "bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900")}>
        {contenido}
      </Link>
    );
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-[13px] text-slate-600 sm:px-5">
      <label className="flex items-center gap-2">
        <span className="hidden sm:inline">Registros por página</span>
        <span className="sm:hidden">Por página</span>
        <select
          className="campo min-h-8 w-auto py-1 pr-8 pl-2.5"
          value={porPagina}
          onChange={(e) => router.push(url({ porPagina: e.target.value, pagina: 1 }))}
        >
          {[10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          {desde}–{hasta} de {total}
        </span>
        <div className={cn("flex items-center gap-1.5", paginas <= 1 && "opacity-60")}>
          {enlace(pagina - 1, <ChevronLeftIcon className="size-4" />, "Página anterior")}
          <span className="min-w-12 text-center tabular-nums">
            {pagina} / {paginas}
          </span>
          {enlace(pagina + 1, <ChevronRightIcon className="size-4" />, "Página siguiente")}
        </div>
      </div>
    </div>
  );
}
