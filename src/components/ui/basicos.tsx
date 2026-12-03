import Link from "next/link";
import clsx, { type ClassValue } from "clsx";
import type { EstadoInscripcion, EstadoRevision, RolAsignacion } from "@prisma/client";
import {
  COLOR_ESTADO_INSCRIPCION,
  COLOR_ESTADO_REVISION,
  ETIQUETA_ESTADO_INSCRIPCION,
  ETIQUETA_ESTADO_REVISION,
  ETIQUETA_ROL_ASIGNACION,
} from "@/lib/dominio";

export const cn = (...v: ClassValue[]) => clsx(v);

// ─── Botones ───────────────────────────────────────────────────────────────────
export type VarianteBoton = "primario" | "secundario" | "peligro" | "fantasma" | "exito";

const VARIANTES: Record<VarianteBoton, string> = {
  primario: "bg-primario text-white hover:bg-primario-oscuro shadow-sm",
  secundario: "bg-white text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50",
  peligro: "bg-white text-red-700 ring-1 ring-inset ring-red-300 hover:bg-red-50",
  fantasma: "text-slate-600 hover:bg-slate-100",
  exito: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
};

export function clsBoton(variante: VarianteBoton = "primario", tamano: "sm" | "md" = "md") {
  return cn(
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario",
    tamano === "sm" ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
    VARIANTES[variante],
  );
}

export function EnlaceBoton({
  href,
  variante = "secundario",
  tamano = "md",
  className,
  children,
  ...resto
}: { href: string; variante?: VarianteBoton; tamano?: "sm" | "md"; className?: string; children: React.ReactNode } & Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
>) {
  return (
    <Link href={href} className={cn(clsBoton(variante, tamano), className)} {...resto}>
      {children}
    </Link>
  );
}

// ─── Contenedores ──────────────────────────────────────────────────────────────
export function Tarjeta({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-xl bg-white shadow-sm ring-1 ring-slate-200", className)}>{children}</section>;
}

export function TituloTarjeta({
  titulo,
  descripcion,
  acciones,
}: {
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-0.5 text-sm text-slate-500">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function EncabezadoPagina({
  titulo,
  subtitulo,
  acciones,
  migas,
}: {
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  acciones?: React.ReactNode;
  migas?: { href?: string; texto: string }[];
}) {
  return (
    <header className="mb-6">
      {migas && migas.length > 0 && (
        <nav aria-label="Ruta" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500">
          {migas.map((m, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <span aria-hidden>/</span>}
              {m.href ? (
                <Link href={m.href} className="hover:text-primario hover:underline">
                  {m.texto}
                </Link>
              ) : (
                <span className="text-slate-700">{m.texto}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-sm text-slate-600">{subtitulo}</p>}
        </div>
        {acciones && <div className="flex flex-wrap items-center gap-2 no-imprimir">{acciones}</div>}
      </div>
    </header>
  );
}

export function Kpi({
  etiqueta,
  valor,
  detalle,
  tono = "neutro",
  icono,
}: {
  etiqueta: string;
  valor: React.ReactNode;
  detalle?: React.ReactNode;
  tono?: "neutro" | "rojo" | "verde" | "ambar";
  icono?: React.ReactNode;
}) {
  const tonos = {
    neutro: "text-slate-900",
    rojo: "text-primario",
    verde: "text-emerald-700",
    ambar: "text-amber-700",
  };
  return (
    <Tarjeta className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{etiqueta}</p>
        {icono && <span className="text-slate-400">{icono}</span>}
      </div>
      <p className={cn("mt-2 text-3xl font-bold tabular-nums", tonos[tono])}>{valor}</p>
      {detalle && <p className="mt-1 text-sm text-slate-500">{detalle}</p>}
    </Tarjeta>
  );
}

export function BarraProgreso({ valor, className, etiqueta }: { valor: number; className?: string; etiqueta?: string }) {
  const v = Math.max(0, Math.min(100, valor));
  const color = v >= 100 ? "bg-emerald-500" : v > 0 ? "bg-amber-500" : "bg-slate-300";
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-200", className)}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={etiqueta ?? "Avance"}
    >
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-sm font-medium text-slate-700">{titulo}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

// ─── Insignias ─────────────────────────────────────────────────────────────────
const BASE_INSIGNIA = "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset";

export function BadgeEstadoRevision({ estado }: { estado: EstadoRevision }) {
  return <span className={cn(BASE_INSIGNIA, COLOR_ESTADO_REVISION[estado])}>{ETIQUETA_ESTADO_REVISION[estado]}</span>;
}

export function BadgeEstadoInscripcion({ estado }: { estado: EstadoInscripcion }) {
  return <span className={cn(BASE_INSIGNIA, COLOR_ESTADO_INSCRIPCION[estado])}>{ETIQUETA_ESTADO_INSCRIPCION[estado]}</span>;
}

const COLOR_ROL: Record<RolAsignacion, string> = {
  principal: "bg-primario-suave text-primario-oscuro ring-red-200",
  alterno: "bg-sky-50 text-sky-800 ring-sky-200",
  apoyo: "bg-slate-100 text-slate-700 ring-slate-300",
};

export function BadgeRol({ rol }: { rol: RolAsignacion }) {
  return <span className={cn(BASE_INSIGNIA, COLOR_ROL[rol])}>{ETIQUETA_ROL_ASIGNACION[rol]}</span>;
}

export function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn(BASE_INSIGNIA, "bg-slate-50 text-slate-700 ring-slate-200", className)}>{children}</span>;
}
