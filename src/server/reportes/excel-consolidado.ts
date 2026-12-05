import type ExcelJS from "exceljs";
import { ESTADOS_REVISION, ETIQUETA_ESTADO_INSCRIPCION, ETIQUETA_ESTADO_REVISION, etiquetaSistema } from "@/lib/dominio";
import type { SistemaReporte } from "./datos";
import {
  ARGB,
  BORDE_FINO,
  configurarImpresion,
  estilizarCuerpo,
  estilizarEncabezado,
  fechaSolo,
  libroABuffer,
  nuevoLibro,
  relleno,
  textoGenerado,
  tituloHoja,
} from "./excel-base";

/** Fila donde empiezan los datos de la hoja «Consolidado» (como en el Excel original). */
const FILA_INICIO_CONSOLIDADO = 5;

/**
 * Libro que replica «Consolidado anexos RCT por sistema administrativo GOREMAD.xlsx»
 * con los datos actuales: hojas Resumen (fórmulas COUNTIF/COUNTIFS), Consolidado y
 * Registro de integrantes.
 */
export async function generarConsolidadoXlsx(
  sistemas: SistemaReporte[],
  meta: { usuario: string; unidad: string; incluirPendientes?: boolean },
): Promise<Buffer> {
  const wb = nuevoLibro();
  // El orden de creación define el orden de las pestañas.
  const wsResumen = wb.addWorksheet("Resumen", { properties: { tabColor: { argb: ARGB.rojo } } });
  const wsConsolidado = wb.addWorksheet("Consolidado");
  const wsIntegrantes = wb.addWorksheet("Registro de integrantes");

  const ultimaFila = hojaConsolidado(wsConsolidado, sistemas, meta.usuario, meta.unidad);
  hojaResumen(wsResumen, sistemas, ultimaFila, meta.usuario, meta.unidad);
  hojaIntegrantes(wsIntegrantes, sistemas, Boolean(meta.incluirPendientes), meta.usuario, meta.unidad);

  return libroABuffer(wb);
}

// ─── Consolidado ───────────────────────────────────────────────────────────────
function hojaConsolidado(ws: ExcelJS.Worksheet, sistemas: SistemaReporte[], usuario: string, unidad: string): number {
  const anchos = [5, 22, 8, 38, 48, 32, 34, 26, 30, 44, 46, 15, 22, 12, 34];
  ws.columns = anchos.map((width) => ({ width }));

  tituloHoja(
    ws,
    `Cuadro consolidado de anexos por sistema administrativo – ${unidad}`,
    "Formatos de Rendición de Cuentas y Transferencia – Sección I: Sistemas Administrativos (entidades). " +
      "Asignación de unidades propuesta a partir del organigrama; validar con el ROF/MOF vigente.",
  );
  const nota = ws.getCell("A3");
  nota.value =
    "Columnas amarillas (L a O): avance de revisión que registra el equipo. La unidad responsable elabora el anexo y firma " +
    `como responsable del sistema; las unidades de la columna J aportan información. ${textoGenerado(usuario)}.`;
  nota.font = { size: 9, color: { argb: ARGB.gris } };

  const encabezados = [
    "N°",
    "Sistema administrativo",
    "N° anexo",
    "Título del anexo",
    "Información que contiene",
    "Fuente de información",
    "Base normativa principal",
    "Ente rector",
    "Unidad responsable",
    "Unidades que aportan información",
    "Criterio de asignación",
    "Estado de revisión",
    "Profesional asignado",
    "Fecha de revisión",
    "Observaciones",
  ];
  const filaEnc = ws.getRow(FILA_INICIO_CONSOLIDADO - 1);
  filaEnc.values = encabezados;
  estilizarEncabezado(filaEnc, 1, encabezados.length);
  for (let c = 12; c <= 15; c++) filaEnc.getCell(c).fill = relleno("FFFFE699");

  let r = FILA_INICIO_CONSOLIDADO;
  for (const s of sistemas) {
    for (const a of s.anexos) {
      const fila = ws.getRow(r);
      fila.values = [
        a.orden,
        etiquetaSistema(s),
        a.numero,
        a.titulo,
        a.informacion,
        a.fuente,
        a.baseNormativa,
        a.enteRector,
        a.unidadResponsable,
        a.unidadesAportan ?? "—",
        a.criterioAsignacion ?? "",
        ETIQUETA_ESTADO_REVISION[a.estadoRevision],
        a.profesionalAsignado ?? "",
        fechaSolo(a.fechaRevision),
        a.observaciones ?? "",
      ];
      r++;
    }
  }
  const ultima = r - 1;

  if (ultima >= FILA_INICIO_CONSOLIDADO) {
    estilizarCuerpo(ws, FILA_INICIO_CONSOLIDADO, ultima, 1, encabezados.length);
    for (let f = FILA_INICIO_CONSOLIDADO; f <= ultima; f++) {
      const fila = ws.getRow(f);
      fila.getCell(1).alignment = { vertical: "top", horizontal: "center" };
      fila.getCell(3).alignment = { vertical: "top", horizontal: "center" };
      for (let c = 12; c <= 15; c++) fila.getCell(c).fill = relleno(ARGB.amarillo);
      fila.getCell(14).numFmt = "dd/mm/yyyy";
      fila.getCell(12).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`"${ESTADOS_REVISION.map((e) => ETIQUETA_ESTADO_REVISION[e]).join(",")}"`],
        showErrorMessage: true,
        errorTitle: "Estado no válido",
        error: "Elija un estado de la lista.",
      };
    }
    ws.autoFilter = { from: { row: FILA_INICIO_CONSOLIDADO - 1, column: 1 }, to: { row: ultima, column: encabezados.length } };
  }

  const fuente = ws.getCell(`A${ultima + 2}`);
  fuente.value =
    "Fuente: formatos RCT Sección I (sistemas administrativos), consolidado V.2 y organigrama del GOREMAD. " +
    "Datos actualizados desde el sistema de Rendición de Cuentas y Transferencia (solo sistemas activos).";
  fuente.font = { size: 9, italic: true, color: { argb: ARGB.gris } };

  ws.views = [{ state: "frozen", xSplit: 0, ySplit: FILA_INICIO_CONSOLIDADO - 1 }];
  configurarImpresion(ws);
  return ultima;
}

// ─── Resumen ───────────────────────────────────────────────────────────────────
function hojaResumen(ws: ExcelJS.Worksheet, sistemas: SistemaReporte[], ultimaConsolidado: number, usuario: string, unidad: string) {
  ws.columns = [5, 30, 36, 34, 40, 18, 10, 40, 14, 11, 11, 11, 11, 13, 11, 13, 12, 40].map((width) => ({ width }));
  tituloHoja(
    ws,
    `Resumen por sistema administrativo – ${unidad}`,
    "Número de anexos, unidad responsable principal y avance de revisión (se actualiza con la columna «Estado de revisión» de la hoja Consolidado).",
  );
  ws.getCell("A3").value = textoGenerado(usuario);
  ws.getCell("A3").font = { size: 9, color: { argb: ARGB.gris } };

  const encabezados = [
    "N°",
    "Sistema administrativo",
    "Denominación en el formato",
    "Ente rector",
    "Archivo fuente",
    "Anexos",
    "N° de anexos",
    "Unidad responsable principal",
    "Depende de",
    "Pendiente",
    "En revisión",
    "Observado",
    "Conforme",
    "No aplica (justificado)",
    "% revisado",
    "Integrantes confirmados",
    "Cupos referenciales",
    "Responsable ante Contraloría (principal)",
  ];
  const filaEnc = ws.getRow(4);
  filaEnc.values = encabezados;
  estilizarEncabezado(filaEnc, 1, encabezados.length);

  const rangoB = `Consolidado!$B$${FILA_INICIO_CONSOLIDADO}:$B$${ultimaConsolidado}`;
  const rangoL = `Consolidado!$L$${FILA_INICIO_CONSOLIDADO}:$L$${ultimaConsolidado}`;
  const rangoC = `Consolidado!$C$${FILA_INICIO_CONSOLIDADO}:$C$${ultimaConsolidado}`;
  // Columnas J..N = estados en el mismo orden que ESTADOS_REVISION
  const columnasEstado = ["J", "K", "L", "M", "N"] as const;

  const primera = 5;
  let r = primera;
  for (const s of sistemas) {
    const fila = ws.getRow(r);
    fila.getCell("A").value = s.numero;
    fila.getCell("B").value = etiquetaSistema(s);
    fila.getCell("C").value = s.denominacion;
    fila.getCell("D").value = s.enteRector;
    // Con enlace al formato del sistema, la celda abre el archivo (Drive, etc.)
    fila.getCell("E").value = s.enlaceFormato
      ? { text: s.archivoFuente || "Formato de anexos", hyperlink: s.enlaceFormato }
      : (s.archivoFuente ?? "");
    fila.getCell("F").value = s.anexos.map((a) => a.numero).join(", ");
    fila.getCell("G").value = { formula: `COUNTIF(${rangoB},$B${r})`, result: s.totalAnexos };
    fila.getCell("H").value = s.unidadResponsable;
    fila.getCell("I").value = s.dependeDe ?? "";
    ESTADOS_REVISION.forEach((estado, i) => {
      fila.getCell(columnasEstado[i]).value = {
        formula: `COUNTIFS(${rangoB},$B${r},${rangoL},"${ETIQUETA_ESTADO_REVISION[estado]}")`,
        result: s.conteo[estado],
      };
    });
    fila.getCell("O").value = { formula: `IF(G${r}=0,0,(M${r}+N${r})/G${r})`, result: s.porcentaje / 100 };
    fila.getCell("P").value = s.confirmados;
    fila.getCell("Q").value = s.cupos;
    fila.getCell("R").value = s.responsablePrincipal ?? "Sin responsable principal";
    r++;
  }
  const ultima = r - 1;
  if (ultima >= primera) estilizarCuerpo(ws, primera, ultima, 1, encabezados.length);

  // Fila TOTAL
  const total = ws.getRow(r);
  const suma = (col: string) => ({
    formula: `SUM(${col}${primera}:${col}${ultima})`,
    result: sistemas.reduce((n, s) => n + valorColumna(s, col), 0),
  });
  total.getCell("B").value = "TOTAL";
  for (const col of ["G", "J", "K", "L", "M", "N", "P", "Q"]) total.getCell(col).value = suma(col);
  const totAnexos = sistemas.reduce((n, s) => n + s.totalAnexos, 0);
  const totRevisados = sistemas.reduce((n, s) => n + s.conteo.conforme + s.conteo.no_aplica, 0);
  total.getCell("O").value = { formula: `IF(G${r}=0,0,(M${r}+N${r})/G${r})`, result: totAnexos ? totRevisados / totAnexos : 0 };
  for (let c = 1; c <= encabezados.length; c++) {
    const celda = total.getCell(c);
    celda.font = { bold: true };
    celda.fill = relleno(ARGB.totales);
    celda.border = BORDE_FINO;
  }

  // Formatos numéricos y alineación
  for (let f = primera; f <= r; f++) {
    const fila = ws.getRow(f);
    fila.getCell("O").numFmt = "0.0%";
    for (const col of ["A", "G", "J", "K", "L", "M", "N", "O", "P", "Q"]) {
      fila.getCell(col).alignment = { vertical: "top", horizontal: "center" };
    }
  }

  // Fila de control (como el original)
  const control = ws.getRow(r + 1);
  control.getCell("B").value = `Control: el total de anexos debe ser ${totAnexos} (= filas de la hoja Consolidado).`;
  control.getCell("B").font = { italic: true, size: 9, color: { argb: ARGB.gris } };
  control.getCell("G").value = {
    formula: `IF(G${r}=COUNTA(${rangoC}),"OK","Revisar")`,
    result: "OK",
  };
  control.getCell("G").font = { bold: true, color: { argb: "FF047857" } };

  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 4 }];
  configurarImpresion(ws);
}

function valorColumna(s: SistemaReporte, col: string): number {
  switch (col) {
    case "G":
      return s.totalAnexos;
    case "J":
      return s.conteo.pendiente;
    case "K":
      return s.conteo.en_revision;
    case "L":
      return s.conteo.observado;
    case "M":
      return s.conteo.conforme;
    case "N":
      return s.conteo.no_aplica;
    case "P":
      return s.confirmados;
    case "Q":
      return s.cupos;
    default:
      return 0;
  }
}

// ─── Registro de integrantes ───────────────────────────────────────────────────
function hojaIntegrantes(ws: ExcelJS.Worksheet, sistemas: SistemaReporte[], incluirPendientes: boolean, usuario: string, unidad: string) {
  // Columna A vacía y angosta, como en el original (la tabla empieza en B).
  const anchos = [3, 6, 26, 9, 44, 11, 34, 12, 28, 26, 30, ...(incluirPendientes ? [13] : [])];
  ws.columns = anchos.map((width) => ({ width }));

  tituloHoja(
    ws,
    `Registro de integrantes por anexo – ${unidad}`,
    incluirPendientes
      ? "Integrantes confirmados e inscripciones pendientes de aprobación (resaltadas en ámbar)."
      : "Integrantes confirmados del equipo de transferencia.",
    2,
  );
  ws.getCell("K2").value = textoGenerado(usuario);
  ws.getCell("K2").font = { size: 9, color: { argb: ARGB.gris } };

  const encabezados = [
    "N°",
    "SISTEMA ADMINISTRATIVO",
    "N° ANEXO",
    "TÍTULO DEL ANEXO",
    "DNI",
    "APELLIDOS Y NOMBRES",
    "CELULAR",
    "CORREO",
    "CARGO",
    "UNIDAD ORGÁNICA",
    ...(incluirPendientes ? ["ESTADO"] : []),
  ];
  const colFin = 1 + encabezados.length; // B..
  const filaEnc = ws.getRow(3);
  encabezados.forEach((e, i) => (filaEnc.getCell(2 + i).value = e));
  estilizarEncabezado(filaEnc, 2, colFin);

  let r = 4;
  for (const s of sistemas) {
    for (const a of s.anexos) {
      const filas = Math.max(a.cuposReferencia, a.integrantes.length, 1);
      const desde = r;
      for (let k = 0; k < filas; k++) {
        const fila = ws.getRow(r);
        fila.getCell(2).value = a.orden;
        fila.getCell(3).value = etiquetaSistema(s);
        fila.getCell(4).value = a.numero;
        fila.getCell(5).value = a.titulo;
        const i = a.integrantes[k];
        if (i) {
          fila.getCell(6).value = i.dni;
          fila.getCell(7).value = `${i.apellidos}, ${i.nombres}`;
          fila.getCell(8).value = i.celular;
          fila.getCell(9).value = i.correo ?? "";
          fila.getCell(10).value = i.cargo ?? "";
          fila.getCell(11).value = i.unidadOrganica ?? "";
          if (incluirPendientes) {
            fila.getCell(12).value = ETIQUETA_ESTADO_INSCRIPCION[i.estado];
            if (i.estado !== "confirmado") {
              for (let c = 6; c <= colFin; c++) fila.getCell(c).fill = relleno(ARGB.ambarSuave);
            }
          }
        }
        r++;
      }
      const hasta = r - 1;
      estilizarCuerpo(ws, desde, hasta, 2, colFin);
      for (let c = 2; c <= 5; c++) {
        if (hasta > desde) ws.mergeCells(desde, c, hasta, c);
        ws.getCell(desde, c).alignment = {
          vertical: "middle",
          horizontal: c === 2 || c === 4 ? "center" : "left",
          wrapText: true,
        };
      }
    }
  }

  ws.views = [{ state: "frozen", xSplit: 0, ySplit: 3 }];
  configurarImpresion(ws);
}
