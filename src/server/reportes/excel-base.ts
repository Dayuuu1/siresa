import ExcelJS from "exceljs";
import { ENTIDAD } from "@/lib/dominio";
import { formatFechaHora } from "@/lib/fechas";

export const ARGB = {
  cabecera: "FFE2E8F0",
  borde: "FFCBD5E1",
  amarillo: "FFFFF2CC",
  ambarSuave: "FFFEF3C7",
  rojo: "FFD32F2F",
  texto: "FF0F172A",
  gris: "FF64748B",
  totales: "FFF1F5F9",
};

export const BORDE_FINO: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: ARGB.borde } },
  left: { style: "thin", color: { argb: ARGB.borde } },
  bottom: { style: "thin", color: { argb: ARGB.borde } },
  right: { style: "thin", color: { argb: ARGB.borde } },
};

export function nuevoLibro(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SIRESA - GOREMAD";
  wb.company = ENTIDAD;
  wb.created = new Date();
  // Excel recalcula las fórmulas (COUNTIF/COUNTIFS del Resumen) al abrir el libro.
  wb.calcProperties = { fullCalcOnLoad: true };
  return wb;
}

export async function libroABuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function relleno(argb: string): ExcelJS.Fill {
  return { type: "pattern", pattern: "solid", fgColor: { argb } };
}

/** Encabezado de tabla: fondo #E2E8F0, negrita, centrado, con ajuste de texto. */
export function estilizarEncabezado(fila: ExcelJS.Row, desde = 1, hasta = fila.cellCount) {
  fila.height = 30;
  for (let c = desde; c <= hasta; c++) {
    const celda = fila.getCell(c);
    celda.font = { bold: true, color: { argb: ARGB.texto }, size: 10 };
    celda.fill = relleno(ARGB.cabecera);
    celda.border = BORDE_FINO;
    celda.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  }
}

/** Bordes finos + ajuste de texto arriba-izquierda en un rango de celdas. */
export function estilizarCuerpo(ws: ExcelJS.Worksheet, filaDesde: number, filaHasta: number, colDesde: number, colHasta: number) {
  for (let r = filaDesde; r <= filaHasta; r++) {
    for (let c = colDesde; c <= colHasta; c++) {
      const celda = ws.getCell(r, c);
      celda.border = BORDE_FINO;
      celda.alignment = { vertical: "top", wrapText: true, ...(celda.alignment ?? {}) };
    }
  }
}

/** Título (fila 1, rojo) y subtítulo (fila 2) de hoja. */
export function tituloHoja(ws: ExcelJS.Worksheet, titulo: string, subtitulo: string, columna = 1) {
  const t = ws.getCell(1, columna);
  t.value = titulo;
  t.font = { bold: true, size: 14, color: { argb: ARGB.rojo } };
  const s = ws.getCell(2, columna);
  s.value = subtitulo;
  s.font = { italic: true, size: 10, color: { argb: ARGB.gris } };
}

export function textoGenerado(usuario: string): string {
  return `Generado por SIRESA el ${formatFechaHora(new Date())} — ${usuario}`;
}

/**
 * Excel no maneja zonas horarias: se desplaza a la hora de Lima (UTC−5, sin horario de verano)
 * para que la celda muestre la hora local.
 */
export function fechaHoraLima(d: Date | null | undefined): Date | null {
  return d ? new Date(d.getTime() - 5 * 3600 * 1000) : null;
}

/** Columnas DATE (medianoche UTC) se escriben tal cual. */
export function fechaSolo(d: Date | null | undefined): Date | null {
  return d ?? null;
}

export function configurarImpresion(ws: ExcelJS.Worksheet, horizontal = true) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: horizontal ? "landscape" : "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
  };
}
