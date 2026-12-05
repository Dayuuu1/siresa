"use client";

import { useRef, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRightStartOnRectangleIcon,
  Bars3Icon,
  BuildingOffice2Icon,
  BuildingLibraryIcon,
  Cog6ToothIcon,
  DocumentChartBarIcon,
  InboxArrowDownIcon,
  Squares2X2Icon,
  TableCellsIcon,
  UsersIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { DocumentCheckIcon } from "@heroicons/react/24/solid";
import { cn } from "@/components/ui/basicos";
import { cerrarSesion } from "@/app/login/actions";
import { cambiarUnidadAction } from "@/app/(app)/ue/actions";

const ICONOS = {
  resumen: Squares2X2Icon,
  sistemas: BuildingLibraryIcon,
  anexos: TableCellsIcon,
  inscripciones: InboxArrowDownIcon,
  integrantes: UsersIcon,
  reportes: DocumentChartBarIcon,
  admin: Cog6ToothIcon,
} as const;

export type ItemNav = { href: string; texto: string; icono: keyof typeof ICONOS; contador?: number; grupo?: "gestion" };
type UsuarioNav = { nombre: string; rol: string };
export type UnidadNav = { slug: string; nombreCorto: string; nombre: string };

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-3 rounded-lg">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primario text-white shadow-xs">
        <DocumentCheckIcon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[13px] font-semibold text-slate-900">Rendición de Cuentas</span>
        <span className="block text-[13px] font-semibold text-slate-900">y Transferencia</span>
      </span>
    </Link>
  );
}

/**
 * Unidad ejecutora de trabajo: las páginas muestran los datos de la UE elegida.
 * Al cambiarla se guarda la elección y la página actual se vuelve a mostrar con esa UE.
 */
function SelectorUnidad({ unidades, actual }: { unidades: UnidadNav[]; actual: UnidadNav }) {
  const router = useRouter();
  const [cambiando, iniciar] = useTransition();
  const cambiar = (slug: string) =>
    iniciar(async () => {
      if (await cambiarUnidadAction(slug)) router.refresh();
    });
  return (
    <div className="border-b border-slate-200 px-3 py-3">
      <label htmlFor="selector-ue" className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
        <BuildingOffice2Icon className="size-3.5" aria-hidden />
        Unidad ejecutora
      </label>
      <select
        id="selector-ue"
        value={actual.slug}
        title={actual.nombre}
        onChange={(e) => cambiar(e.target.value)}
        disabled={cambiando}
        aria-busy={cambiando}
        className="campo min-h-9 py-1.5 text-sm font-medium disabled:opacity-60"
      >
        {unidades.map((u) => (
          <option key={u.slug} value={u.slug}>
            {u.nombreCorto}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Contenido del menú lateral (escritorio) y del cajón (teléfonos y tabletas). */
function Menu({
  items,
  usuario,
  unidades,
  unidadActual,
  onNavegar,
}: {
  items: ItemNav[];
  usuario: UsuarioNav;
  unidades: UnidadNav[];
  unidadActual: UnidadNav;
  onNavegar?: () => void;
}) {
  const pathname = usePathname();
  const activo = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const principales = items.filter((i) => !i.grupo);
  const gestion = items.filter((i) => i.grupo === "gestion");

  const enlace = (it: ItemNav) => {
    const Icono = ICONOS[it.icono];
    const actual = activo(it.href);
    return (
      <li key={it.href}>
        <Link
          href={it.href}
          onClick={onNavegar}
          aria-current={actual ? "page" : undefined}
          className={cn(
            "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            actual ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
          )}
        >
          {actual && <span className="absolute inset-y-2 -left-3 w-0.5 rounded-full bg-primario" aria-hidden />}
          <Icono className={cn("size-5 shrink-0", actual ? "text-primario" : "text-slate-400 group-hover:text-slate-500")} aria-hidden />
          <span className="truncate">{it.texto}</span>
          {it.contador ? (
            <span className="ml-auto min-w-5 rounded-full bg-primario px-1.5 py-0.5 text-center text-[11px] leading-none font-semibold text-white tabular-nums">
              {it.contador}
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-slate-200 px-5">
        <Marca />
      </div>
      <SelectorUnidad unidades={unidades} actual={unidadActual} />
      <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-0.5">{principales.map(enlace)}</ul>
        {gestion.length > 0 && (
          <>
            <p className="mt-6 mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Gestión</p>
            <ul className="space-y-0.5">{gestion.map(enlace)}</ul>
          </>
        )}
      </nav>
      <div className="shrink-0 border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
            {iniciales(usuario.nombre)}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-slate-900">{usuario.nombre}</p>
            <p className="truncate text-xs text-slate-500">{usuario.rol}</p>
          </div>
          <form action={cerrarSesion}>
            <button
              type="submit"
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <ArrowRightStartOnRectangleIcon className="size-5" />
            </button>
          </form>
        </div>
        <p className="mt-2 px-2 text-[11px] leading-4 text-slate-400">Gobierno Regional Madre de Dios · Sección I</p>
      </div>
    </div>
  );
}

/**
 * Marco de la aplicación: menú lateral fijo desde lg; en pantallas menores, barra superior
 * con botón que abre el menú como cajón lateral.
 */
export function MarcoApp({
  items,
  usuario,
  unidades,
  unidadActual,
  children,
}: {
  items: ItemNav[];
  usuario: UsuarioNav;
  unidades: UnidadNav[];
  unidadActual: UnidadNav;
  children: React.ReactNode;
}) {
  const cajon = useRef<HTMLDialogElement>(null);
  const cerrar = () => cajon.current?.close();
  const pendientes = items.reduce((n, i) => n + (i.contador ?? 0), 0);

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block no-imprimir">
        <Menu items={items} usuario={usuario} unidades={unidades} unidadActual={unidadActual} />
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:hidden no-imprimir">
        <button
          type="button"
          onClick={() => cajon.current?.showModal()}
          className="relative -ml-2 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Abrir menú"
        >
          <Bars3Icon className="size-6" />
          {pendientes > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primario ring-2 ring-white" aria-hidden />}
        </button>
        <Marca />
        <span className="ml-auto hidden max-w-36 truncate rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 sm:inline" title={unidadActual.nombre}>
          {unidadActual.nombreCorto}
        </span>
        <span className="ml-auto grid size-8 sm:ml-2 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600" title={usuario.nombre}>
          {iniciales(usuario.nombre)}
        </span>
      </header>

      <dialog
        ref={cajon}
        className="cajon m-0 h-dvh max-h-none w-[min(18rem,85vw)] max-w-none bg-white p-0 shadow-2xl lg:hidden"
        aria-label="Menú"
        onClick={(e) => e.target === e.currentTarget && cerrar()}
      >
        <button
          type="button"
          onClick={cerrar}
          className="absolute top-3.5 right-3 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Cerrar menú"
        >
          <XMarkIcon className="size-5" />
        </button>
        <Menu items={items} usuario={usuario} unidades={unidades} unidadActual={unidadActual} onNavegar={cerrar} />
      </dialog>

      <div className="lg:pl-64 print:pl-0">
        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
