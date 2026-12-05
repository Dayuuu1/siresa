"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui/basicos";

const PESTANAS = [
  { href: "/admin/usuarios", texto: "Usuarios" },
  { href: "/admin/inscripcion", texto: "Formulario de inscripción" },
  { href: "/admin/catalogo", texto: "Catálogo" },
  { href: "/admin/auditoria", texto: "Auditoría" },
];

export function SubNavAdmin() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administración" className="desplazable -mx-4 flex gap-1 border-b border-slate-200 px-4 sm:mx-0 sm:px-0 no-imprimir">
      {PESTANAS.map((p) => {
        const activa = pathname === p.href || pathname.startsWith(`${p.href}/`);
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              activa ? "border-primario text-slate-900" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800",
            )}
          >
            {p.texto}
          </Link>
        );
      })}
    </nav>
  );
}
