import Link from "next/link";
import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { prisma } from "@/lib/prisma";
import { requireUsuario } from "@/lib/auth/usuario";
import { ENTIDAD, ETIQUETA_ROL_USUARIO } from "@/lib/dominio";
import { esAdmin, esOperador } from "@/lib/permisos";
import { NavPrincipal, type ItemNav } from "@/components/app/nav-principal";
import { cerrarSesion } from "@/app/login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const usuario = await requireUsuario();

  const pendientes = await prisma.inscripcion.count({
    where: {
      estado: "pendiente",
      ...(esOperador(usuario) ? { anexo: { sistemaId: { in: usuario.sistemaIds } } } : {}),
    },
  });

  const items: ItemNav[] = [
    { href: "/", texto: "Resumen" },
    { href: "/sistemas", texto: "Sistemas" },
    { href: "/anexos", texto: "Consolidado de anexos" },
    { href: "/inscripciones", texto: "Inscripciones", contador: pendientes },
    { href: "/integrantes", texto: "Integrantes" },
    { href: "/reportes", texto: "Reportes" },
    ...(esAdmin(usuario) ? [{ href: "/admin", texto: "Administración" }] : []),
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white no-imprimir">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 pt-3 sm:px-6">
          <Link href="/" className="flex items-baseline gap-3">
            <span className="text-xl font-bold tracking-tight text-slate-900">
              SIRE<span className="text-primario">SA</span>
            </span>
            <span className="hidden text-xs font-medium uppercase tracking-wide text-slate-500 sm:inline">{ENTIDAD}</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-medium text-slate-800">{usuario.name}</p>
              <p className="text-xs text-slate-500">{ETIQUETA_ROL_USUARIO[usuario.rol]}</p>
            </div>
            <form action={cerrarSesion}>
              <button
                type="submit"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-primario"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <ArrowRightStartOnRectangleIcon className="size-5" />
              </button>
            </form>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <NavPrincipal items={items} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      <footer className="border-t border-slate-200 bg-white py-3 text-center text-xs text-slate-500 no-imprimir">
        SIRESA · Rendición de Cuentas y Transferencia – Sección I · {ENTIDAD}
      </footer>
    </div>
  );
}
