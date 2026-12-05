import { ETIQUETA_ESTADO_REVISION, etiquetaSistema, formatPorcentaje } from "@/lib/dominio";
import { formatFecha } from "@/lib/fechas";
import { totalesRct, type AnexoPendiente, type SistemaReporte } from "./datos";
import type { RowInput } from "jspdf-autotable";
import { crearDocumento, finalizarDocumento, GRIS_TEXTO, MARGEN, parrafo, ROJO, seccion, tabla, type MetaPdf } from "./pdf-base";

// ─── b) Resumen por sistema (A4 horizontal) ────────────────────────────────────
export function generarResumenPdf(sistemas: SistemaReporte[], meta: { usuario: string; unidad: string }): Buffer {
  const m: MetaPdf = {
    titulo: "Resumen por sistema administrativo",
    subtitulo: `Unidad ejecutora: ${meta.unidad}. Rendición de Cuentas y Transferencia - Sección I: Sistemas Administrativos. Avance de revisión de anexos.`,
    usuario: meta.usuario,
    orientacion: "landscape",
  };
  const doc = crearDocumento(m);
  const t = totalesRct(sistemas);

  let y = parrafo(
    doc,
    MARGEN.top,
    `Anexos: ${t.totalAnexos} · Revisados (Conforme + No aplica): ${t.conteo.conforme + t.conteo.no_aplica} (${formatPorcentaje(t.porcentaje)}) · ` +
      `Integrantes confirmados: ${t.confirmados} de ${t.cupos} cupos referenciales.`,
  );
  y += 1;

  tabla(doc, {
    startY: y,
    head: [
      [
        "N°",
        "Sistema administrativo",
        "Unidad responsable principal",
        "Responsable ante Contraloría",
        "N° anexos",
        "Pend.",
        "En rev.",
        "Obs.",
        "Conf.",
        "No aplica",
        "% revisado",
        "Integrantes / cupos",
      ],
    ],
    body: sistemas.map((s) => [
      String(s.numero).padStart(2, "0"),
      s.nombre,
      s.unidadResponsable,
      s.responsablePrincipal ?? "Sin responsable principal",
      s.totalAnexos,
      s.conteo.pendiente,
      s.conteo.en_revision,
      s.conteo.observado,
      s.conteo.conforme,
      s.conteo.no_aplica,
      formatPorcentaje(s.porcentaje),
      `${s.confirmados} / ${s.cupos}`,
    ]),
    foot: [
      [
        "",
        "TOTAL",
        "",
        "",
        t.totalAnexos,
        t.conteo.pendiente,
        t.conteo.en_revision,
        t.conteo.observado,
        t.conteo.conforme,
        t.conteo.no_aplica,
        formatPorcentaje(t.porcentaje),
        `${t.confirmados} / ${t.cupos}`,
      ],
    ],
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { cellWidth: 40 },
      2: { cellWidth: 52 },
      3: { cellWidth: 52 },
      4: { halign: "center", cellWidth: 15 },
      5: { halign: "center", cellWidth: 13 },
      6: { halign: "center", cellWidth: 13 },
      7: { halign: "center", cellWidth: 13 },
      8: { halign: "center", cellWidth: 13 },
      9: { halign: "center", cellWidth: 14 },
      10: { halign: "center", cellWidth: 17 },
      11: { halign: "center", cellWidth: 24 },
    },
    didParseCell: (d) => {
      if (d.section === "body" && d.column.index === 3 && d.cell.raw === "Sin responsable principal") {
        d.cell.styles.textColor = ROJO;
      }
      if ((d.section === "head" || d.section === "foot") && d.column.index >= 4) d.cell.styles.halign = "center";
    },
  });

  return finalizarDocumento(doc, m);
}

// ─── c) Integrantes por anexo (A4 vertical) ────────────────────────────────────
export function generarIntegrantesPdf(
  sistemas: SistemaReporte[],
  meta: { usuario: string; unidad: string; conFirma?: boolean; filtro?: string },
): Buffer {
  const m: MetaPdf = {
    titulo: "Integrantes del equipo de transferencia por anexo",
    subtitulo: `Unidad ejecutora: ${meta.unidad}. ${meta.filtro ? `Sistema: ${meta.filtro}. ` : ""}Solo integrantes confirmados.`,
    usuario: meta.usuario,
    orientacion: "portrait",
  };
  const doc = crearDocumento(m);
  let y = MARGEN.top;

  if (sistemas.length === 0) {
    parrafo(doc, y, "No hay sistemas que coincidan con el filtro.");
    return finalizarDocumento(doc, m);
  }

  for (const s of sistemas) {
    y = seccion(doc, y, etiquetaSistema(s), {
      tamano: 11.5,
      color: ROJO,
      espacioMinimo: 45,
      subtexto: `Unidad responsable: ${s.unidadResponsable}${s.responsablePrincipal ? ` · Responsable ante Contraloría: ${s.responsablePrincipal}` : ""}`,
    });
    for (const a of s.anexos) {
      const confirmados = a.integrantes.filter((i) => i.estado === "confirmado");
      y = seccion(doc, y, `Anexo ${a.numero} - ${a.titulo}`, {
        tamano: 9.5,
        espacioMinimo: 28,
        subtexto: `Unidad responsable: ${a.unidadResponsable} · Integrantes: ${confirmados.length} (cupos referenciales: ${a.cuposReferencia})`,
      });
      const cabecera = ["N°", "DNI", "Apellidos y nombres", "Celular", "Cargo / Unidad orgánica", ...(meta.conFirma ? ["Firma"] : [])];
      const cuerpo: RowInput[] =
        confirmados.length > 0
          ? confirmados.map((i, k) => [
              k + 1,
              i.dni,
              `${i.apellidos}, ${i.nombres}`,
              i.celular,
              [i.cargo, i.unidadOrganica].filter(Boolean).join(" / "),
              ...(meta.conFirma ? [""] : []),
            ])
          : [[{ content: "Sin integrantes confirmados.", colSpan: cabecera.length, styles: { textColor: GRIS_TEXTO, fontStyle: "italic" } }]];
      y =
        tabla(doc, {
          startY: y,
          head: [cabecera],
          body: cuerpo,
          columnStyles: {
            0: { halign: "center", cellWidth: 9 },
            1: { cellWidth: 19 },
            2: { cellWidth: meta.conFirma ? 52 : 62 },
            3: { cellWidth: 20 },
            ...(meta.conFirma ? { 5: { cellWidth: 32, minCellHeight: 9 } } : {}),
          },
        }) + 5;
    }
    y += 2;
  }
  return finalizarDocumento(doc, m);
}

// ─── e) Anexos pendientes de revisión (A4 horizontal) ──────────────────────────
export function generarPendientesPdf(anexos: AnexoPendiente[], meta: { usuario: string; unidad: string }): Buffer {
  const m: MetaPdf = {
    titulo: "Anexos pendientes de revisión",
    subtitulo: `Unidad ejecutora: ${meta.unidad}. Anexos que aún no están Conformes ni «No aplica (justificado)»: ${anexos.length}.`,
    usuario: meta.usuario,
    orientacion: "landscape",
  };
  const doc = crearDocumento(m);
  if (anexos.length === 0) {
    parrafo(doc, MARGEN.top, "Todos los anexos están Conformes o justificados como «No aplica».");
    return finalizarDocumento(doc, m);
  }
  tabla(doc, {
    startY: MARGEN.top,
    head: [["Sistema administrativo", "Anexo", "Título", "Unidad responsable", "Estado", "Profesional asignado", "Fecha rev.", "Observaciones"]],
    body: anexos.map((a) => [
      etiquetaSistema(a.sistema),
      a.numero,
      a.titulo,
      a.unidadResponsable,
      ETIQUETA_ESTADO_REVISION[a.estadoRevision],
      a.profesionalAsignado ?? "",
      a.fechaRevision ? formatFecha(a.fechaRevision) : "",
      a.observaciones ?? "",
    ]),
    columnStyles: {
      0: { cellWidth: 34 },
      1: { halign: "center", cellWidth: 13 },
      2: { cellWidth: 52 },
      3: { cellWidth: 40 },
      4: { cellWidth: 20 },
      5: { cellWidth: 32 },
      6: { halign: "center", cellWidth: 18 },
    },
    didParseCell: (d) => {
      if (d.section === "body" && d.column.index === 4 && d.cell.raw === ETIQUETA_ESTADO_REVISION.observado) {
        d.cell.styles.textColor = [180, 83, 9];
        d.cell.styles.fontStyle = "bold";
      }
    },
  });
  return finalizarDocumento(doc, m);
}
