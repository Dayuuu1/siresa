import Link from "next/link";
import clsx, { type ClassValue } from "clsx";
import { ChevronRightIcon } from "@heroicons/react/20/solid";
import type { EstadoInscripcion, EstadoRevision, RolAsignacion } from "@prisma/client";
import {
  COLOR_ESTADO_INSCRIPCION,
  COLOR_ESTADO_REVISION,
  ESTADOS_REVISION,
  ETIQUETA_ESTADO_INSCRIPCION,
  ETIQUETA_ESTADO_REVISION,
  ETIQUETA_ROL_ASIGNACION,
} from "@/lib/dominio";

export const cn = (...v: ClassValue[]) => clsx(v);

// ─── Botones ───────────────────────────────────────────────────────────────────
export type VarianteBoton = "primario" | "secundario" | "peligro" | "fantasma" | "exito";

const VARIANTES: Record<VarianteBoton, string> = {
  primario: "bg-primario text-white shadow-xs hover:bg-primario-oscuro",
  secundario: "bg-white text-slate-700 shadow-xs ring-1 ring-inset ring-slate-300 hover:bg-slate-50 hover:text-slate-900",
  peligro: "bg-white text-red-700 shadow-xs ring-1 ring-inset ring-red-200 hover:bg-red-50",
  fantasma: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  exito: "bg-emerald-600 text-white shadow-xs hover:bg-emerald-700",
};

export function clsBoton(variante: VarianteBoton = "primario", tamano: "sm" | "md" = "md") {
  return cn(
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0",
    tamano === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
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
  return <section className={cn("rounded-xl border border-slate-200 bg-white shadow-xs", className)}>{children}</section>;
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
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-slate-200 px-4 py-4 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-slate-900">{titulo}</h2>
        {descripcion && <p className="mt-1 text-[13px] leading-5 text-slate-500">{descripcion}</p>}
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
    <header className="mb-6 lg:mb-8">
      {migas && migas.length > 0 && (
        <nav aria-label="Ruta" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-slate-500">
          {migas.map((m, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRightIcon className="size-3.5 shrink-0 text-slate-400" aria-hidden />}
              {m.href ? (
                <Link href={m.href} className="hover:text-slate-900">
                  {m.texto}
                </Link>
              ) : (
                <span className="truncate font-medium text-slate-700" aria-current="page">
                  {m.texto}
                </span>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{titulo}</h1>
          {subtitulo && <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-500">{subtitulo}</p>}
        </div>
        {acciones && <div className="flex shrink-0 flex-wrap items-center gap-2 no-imprimir">{acciones}</div>}
      </div>
    </header>
  );
}

// ─── Cifras ────────────────────────────────────────────────────────────────────
const INDICADOR_TONO = {
  neutro: null,
  rojo: "bg-primario",
  verde: "bg-estado-conforme",
  ambar: "bg-estado-observado",
} as const;

/**
 * Indicador (stat tile): etiqueta, cifra y detalle. La cifra va siempre en tinta de texto;
 * el tono solo agrega un punto junto a la etiqueta (nunca el color solo).
 */
export function Kpi({
  etiqueta,
  valor,
  detalle,
  tono = "neutro",
  icono,
  href,
}: {
  etiqueta: string;
  valor: React.ReactNode;
  detalle?: React.ReactNode;
  tono?: keyof typeof INDICADOR_TONO;
  icono?: React.ReactNode;
  href?: string;
}) {
  const punto = INDICADOR_TONO[tono];
  const contenido = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-[13px] leading-5 font-medium text-slate-500">
          {punto && <span className={cn("size-2 shrink-0 rounded-full", punto)} aria-hidden />}
          <span>{etiqueta}</span>
        </p>
        {icono && <span className="text-slate-400 [&_svg]:size-4">{icono}</span>}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 sm:text-3xl">{valor}</p>
      {detalle && <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-[13px]">{detalle}</p>}
    </>
  );
  const clases = "block rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5";
  return href ? (
    <Link href={href} className={cn(clases, "transition hover:border-slate-300 hover:shadow-sm")}>
      {contenido}
    </Link>
  ) : (
    <section className={clases}>{contenido}</section>
  );
}

/** Medidor de avance: relleno azul sobre una pista del mismo tono. */
export function BarraProgreso({ valor, className, etiqueta }: { valor: number; className?: string; etiqueta?: string }) {
  const v = Math.max(0, Math.min(100, valor));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-dato-pista", className)}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={etiqueta ?? "Avance"}
    >
      <div className="h-full rounded-full bg-dato transition-[width] duration-500" style={{ width: `${v}%` }} />
    </div>
  );
}

/**
 * Barra segmentada con los estados de revisión (un todo dividido en partes) y su leyenda
 * con etiqueta y cantidad, para que el estado nunca dependa solo del color.
 */
export function BarraEstados({ conteo, className }: { conteo: Record<EstadoRevision, number>; className?: string }) {
  const total = ESTADOS_REVISION.reduce((n, e) => n + conteo[e], 0);
  const resumen = ESTADOS_REVISION.map((e) => `${ETIQUETA_ESTADO_REVISION[e]}: ${conteo[e]}`).join(", ");
  return (
    <div className={className}>
      <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`Estados de revisión. ${resumen}`}>
        {total === 0 ? (
          <div className="h-full w-full bg-slate-100" />
        ) : (
          ESTADOS_REVISION.filter((e) => conteo[e] > 0).map((e) => (
            <div
              key={e}
              className={cn("h-full", COLOR_ESTADO_REVISION[e])}
              style={{ flexGrow: conteo[e], flexBasis: 0 }}
              title={`${ETIQUETA_ESTADO_REVISION[e]}: ${conteo[e]}`}
            />
          ))
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-slate-600">
        {ESTADOS_REVISION.map((e) => (
          <li key={e} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", COLOR_ESTADO_REVISION[e])} aria-hidden />
            {ETIQUETA_ESTADO_REVISION[e]}
            <span className="font-semibold tabular-nums text-slate-900">{conteo[e]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Vacio({ titulo, icono, children }: { titulo: string; icono?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icono && <span className="mb-3 grid size-10 place-items-center rounded-full bg-slate-100 text-slate-400 [&_svg]:size-5">{icono}</span>}
      <p className="text-sm font-medium text-slate-900">{titulo}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-slate-500">{children}</div>}
    </div>
  );
}

// ─── Insignias: punto de color + etiqueta en tinta de texto ────────────────────
const BASE_INSIGNIA =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200";

function Punto({ color }: { color: string }) {
  return <span className={cn("size-1.5 shrink-0 rounded-full", color)} aria-hidden />;
}

export function BadgeEstadoRevision({ estado }: { estado: EstadoRevision }) {
  return (
    <span className={BASE_INSIGNIA}>
      <Punto color={COLOR_ESTADO_REVISION[estado]} />
      {ETIQUETA_ESTADO_REVISION[estado]}
    </span>
  );
}

export function BadgeEstadoInscripcion({ estado }: { estado: EstadoInscripcion }) {
  return (
    <span className={BASE_INSIGNIA}>
      <Punto color={COLOR_ESTADO_INSCRIPCION[estado]} />
      {ETIQUETA_ESTADO_INSCRIPCION[estado]}
    </span>
  );
}

const COLOR_ROL: Record<RolAsignacion, string> = {
  principal: "bg-primario",
  alterno: "bg-estado-revision",
  apoyo: "bg-estado-inactivo",
};

export function BadgeRol({ rol }: { rol: RolAsignacion }) {
  return (
    <span className={BASE_INSIGNIA}>
      <Punto color={COLOR_ROL[rol]} />
      {ETIQUETA_ROL_ASIGNACION[rol]}
    </span>
  );
}

const PUNTO_TONO = {
  neutro: null,
  exito: "bg-estado-conforme",
  alerta: "bg-estado-espera",
  peligro: "bg-estado-rechazado",
  info: "bg-estado-revision",
  inactivo: "bg-estado-inactivo",
  marca: "bg-primario",
} as const;
export type TonoChip = keyof typeof PUNTO_TONO;

export function Chip({ children, tono = "neutro", className }: { children: React.ReactNode; tono?: TonoChip; className?: string }) {
  const punto = PUNTO_TONO[tono];
  return (
    <span className={cn(BASE_INSIGNIA, className)}>
      {punto && <Punto color={punto} />}
      {children}
    </span>
  );
}
