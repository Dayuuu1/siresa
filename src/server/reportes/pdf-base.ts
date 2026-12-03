import { jsPDF } from "jspdf";
import { autoTable, type CellInput, type RowInput, type UserOptions } from "jspdf-autotable";
import { ENTIDAD } from "@/lib/dominio";
import { formatFechaHora } from "@/lib/fechas";

export type RGB = [number, number, number];
export const ROJO: RGB = [211, 47, 47];
export const GRIS_CABECERA: RGB = [226, 232, 240];
export const GRIS_TEXTO: RGB = [100, 116, 139];
export const TEXTO: RGB = [15, 23, 42];

/** Margen de página (mm). El superior reserva espacio para el encabezado institucional. */
export const MARGEN = { top: 33, right: 12, bottom: 16, left: 12 };

export type MetaPdf = {
  titulo: string;
  subtitulo?: string;
  usuario: string;
  orientacion: "portrait" | "landscape";
};

/**
 * Las fuentes estándar de jsPDF (Helvetica) solo cubren Latin-1: se conservan tildes,
 * ñ, ° y «», y se reemplaza lo demás (guiones largos, puntos suspensivos, comillas tipográficas).
 */
export function pdfTexto(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  return String(valor)
    .replace(/[‐-―−]/g, "-")
    .replace(/…/g, "...")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/[•●▪]/g, "-")
    .replace(/[   ]/g, " ")
    .replace(/\r/g, "")
    .replace(/[^\n -~¡-ÿ]/g, "?");
}

function limpiarCelda(c: CellInput): CellInput {
  if (c === null || c === undefined) return "";
  if (typeof c === "string" || typeof c === "number" || typeof c === "boolean") return pdfTexto(c);
  if (typeof c === "object" && "content" in c) return { ...c, content: pdfTexto(c.content) };
  return c;
}

function limpiarFilas(filas: RowInput[] | undefined): RowInput[] | undefined {
  return filas?.map((f) => (Array.isArray(f) ? f.map(limpiarCelda) : f));
}

export function crearDocumento(meta: MetaPdf): jsPDF {
  const doc = new jsPDF({ orientation: meta.orientacion, unit: "mm", format: "a4" });
  doc.setProperties({
    title: pdfTexto(meta.titulo),
    subject: pdfTexto(meta.subtitulo ?? ""),
    author: pdfTexto(meta.usuario),
    creator: "SIRESA - GOREMAD",
  });
  doc.setFont("helvetica", "normal");
  return doc;
}

export const anchoPagina = (doc: jsPDF) => doc.internal.pageSize.getWidth();
export const altoPagina = (doc: jsPDF) => doc.internal.pageSize.getHeight();

/** Tabla con el estilo institucional; devuelve la Y final. */
export function tabla(doc: jsPDF, opciones: UserOptions): number {
  autoTable(doc, {
    theme: "grid",
    margin: MARGEN,
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 1.6,
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
      textColor: TEXTO,
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: { fillColor: GRIS_CABECERA, textColor: [51, 65, 85], fontStyle: "bold", fontSize: 7.5, valign: "middle" },
    footStyles: { fillColor: [241, 245, 249], textColor: TEXTO, fontStyle: "bold" },
    ...opciones,
    head: limpiarFilas(opciones.head),
    body: limpiarFilas(opciones.body),
    foot: limpiarFilas(opciones.foot),
  });
  return (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
}

/** Título de sección; salta de página si no hay espacio suficiente. Devuelve la nueva Y. */
export function seccion(
  doc: jsPDF,
  y: number,
  texto: string,
  opciones: { tamano?: number; color?: RGB; espacioMinimo?: number; subtexto?: string } = {},
): number {
  const { tamano = 10.5, color = TEXTO, espacioMinimo = 30 } = opciones;
  if (y + espacioMinimo > altoPagina(doc) - MARGEN.bottom) {
    doc.addPage();
    y = MARGEN.top;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(tamano);
  doc.setTextColor(...color);
  const lineas = doc.splitTextToSize(pdfTexto(texto), anchoPagina(doc) - MARGEN.left - MARGEN.right);
  doc.text(lineas, MARGEN.left, y + 4);
  y += 4 + (lineas.length - 1) * tamano * 0.42;
  if (opciones.subtexto) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS_TEXTO);
    const sub = doc.splitTextToSize(pdfTexto(opciones.subtexto), anchoPagina(doc) - MARGEN.left - MARGEN.right);
    doc.text(sub, MARGEN.left, y + 4);
    y += 4 + (sub.length - 1) * 3.4;
  }
  return y + 2.5;
}

/** Párrafo de texto simple. */
export function parrafo(doc: jsPDF, y: number, texto: string, tamano = 9): number {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(tamano);
  doc.setTextColor(...TEXTO);
  const lineas = doc.splitTextToSize(pdfTexto(texto), anchoPagina(doc) - MARGEN.left - MARGEN.right);
  doc.text(lineas, MARGEN.left, y + 3.5);
  return y + 3.5 + lineas.length * tamano * 0.42 + 1;
}

/**
 * Dibuja en TODAS las páginas el encabezado institucional (entidad, título, fecha/usuario,
 * línea roja) y el pie con numeración; devuelve el PDF como Buffer.
 */
export function finalizarDocumento(doc: jsPDF, meta: MetaPdf): Buffer {
  const total = doc.getNumberOfPages();
  const ancho = anchoPagina(doc);
  const alto = altoPagina(doc);
  const generado = pdfTexto(`Generado: ${formatFechaHora(new Date())} por ${meta.usuario}`);

  for (let i = 1; i <= total; i++) {
    doc.setPage(i);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...TEXTO);
    doc.text(pdfTexto(ENTIDAD), MARGEN.left, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GRIS_TEXTO);
    doc.text(generado, ancho - MARGEN.right, 12, { align: "right" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...ROJO);
    doc.text(pdfTexto(meta.titulo), MARGEN.left, 19);

    if (meta.subtitulo) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...GRIS_TEXTO);
      doc.text(pdfTexto(meta.subtitulo), MARGEN.left, 24.5, { maxWidth: ancho - MARGEN.left - MARGEN.right });
    }

    doc.setDrawColor(...ROJO);
    doc.setLineWidth(0.8);
    doc.line(MARGEN.left, 27.5, ancho - MARGEN.right, 27.5);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(MARGEN.left, alto - 11, ancho - MARGEN.right, alto - 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GRIS_TEXTO);
    doc.text(pdfTexto("SIRESA · Rendición de Cuentas y Transferencia - Sección I: Sistemas Administrativos"), MARGEN.left, alto - 7);
    doc.text(`Página ${i} de ${total}`, ancho - MARGEN.right, alto - 7, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}
