"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/basicos";

export type ItemNav = { href: string; texto: string; contador?: number };

/** Pestañas principales: la activa se marca con el rojo institucional. */
export function NavPrincipal({ items }: { items: ItemNav[] }) {
  const pathname = usePathname();
  const activo = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <nav aria-label="Principal" className="-mb-px flex gap-1 overflow-x-auto">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          aria-current={activo(it.href) ? "page" : undefined}
          className={cn(
            "flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors",
            activo(it.href)
              ? "border-primario text-primario"
              : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900",
          )}
        >
          {it.texto}
          {it.contador ? (
            <span className="rounded-full bg-primario px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
              {it.contador}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
