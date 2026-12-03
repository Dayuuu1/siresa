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
    <nav aria-label="Administración" className="flex flex-wrap gap-2 no-imprimir">
      {PESTANAS.map((p) => {
        const activa = pathname === p.href || pathname.startsWith(`${p.href}/`);
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={activa ? "page" : undefined}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              activa ? "bg-primario text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900",
            )}
          >
            {p.texto}
          </Link>
        );
      })}
    </nav>
  );
}
