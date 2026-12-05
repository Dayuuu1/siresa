import { ETIQUETA_ESTADO_INSCRIPCION, ETIQUETA_ESTADO_REVISION, etiquetaSistema } from "@/lib/dominio";
import type { AnexoPendiente, FilaDirectorio } from "./datos";
import {
  ARGB,
  configurarImpresion,
  estilizarCuerpo,
  estilizarEncabezado,
  fechaHoraLima,
  fechaSolo,
  libroABuffer,
  nuevoLibro,
  relleno,
  textoGenerado,
  tituloHoja,
} from "./excel-base";

const FILA_ENCABEZADO = 4;

/** Directorio de integrantes: una fila por inscripción, con autofiltro. */
export async function generarDirectorioXlsx(filas: FilaDirectorio[], meta: { usuario: string; unidad?: string }): Promise<Buffer> {
  const wb = nuevoLibro();
  const ws = wb.addWorksheet("Directorio de integrantes");
  const columnas: { titulo: string; ancho: number }[] = [
    { titulo: "Unidad ejecutora", ancho: 24 },
    { titulo: "Sistema administrativo", ancho: 28 },
    { titulo: "N° anexo", ancho: 9 },
    { titulo: "Título del anexo", ancho: 40 },
    { titulo: "Estado", ancho: 12 },
    { titulo: "DNI", ancho: 11 },
    { titulo: "Apellidos", ancho: 22 },
    { titulo: "Nombres", ancho: 22 },
    { titulo: "Celular", ancho: 12 },
    { titulo: "Correo", ancho: 28 },
    { titulo: "Cargo", ancho: 26 },
    { titulo: "Unidad orgánica", ancho: 30 },
    { titulo: "Origen", ancho: 12 },
    { titulo: "Fecha de inscripción", ancho: 17 },
    { titulo: "Revisado por", ancho: 22 },
    { titulo: "Fecha de revisión", ancho: 17 },
    { titulo: "Motivo (rechazo / retiro)", ancho: 34 },
  ];
  ws.columns = columnas.map((c) => ({ width: c.ancho }));
  tituloHoja(
    ws,
    `Directorio de integrantes del equipo de transferencia – ${meta.unidad ?? "todas las unidades ejecutoras"}`,
    textoGenerado(meta.usuario),
  );

  const enc = ws.getRow(FILA_ENCABEZADO);
  enc.values = columnas.map((c) => c.titulo);
  estilizarEncabezado(enc, 1, columnas.length);

  let r = FILA_ENCABEZADO + 1;
  for (const f of filas) {
    const fila = ws.getRow(r);
    fila.values = [
      f.unidad.nombreCorto,
      etiquetaSistema(f.anexo.sistema),
      f.anexo.numero,
      f.anexo.titulo,
      ETIQUETA_ESTADO_INSCRIPCION[f.estado],
      f.integrante.dni,
      f.integrante.apellidos,
      f.integrante.nombres,
      f.integrante.celular,
      f.integrante.correo ?? "",
      f.integrante.cargo ?? "",
      f.integrante.unidadOrganica ?? "",
      f.origen === "manual" ? "Registro manual" : "Formulario",
      fechaHoraLima(f.createdAt),
      f.revisadoPor?.name ?? "",
      fechaHoraLima(f.revisadoEn),
      f.motivo ?? "",
    ];
    fila.getCell(14).numFmt = "dd/mm/yyyy hh:mm";
    fila.getCell(16).numFmt = "dd/mm/yyyy hh:mm";
    if (f.estado === "pendiente") fila.getCell(5).fill = relleno(ARGB.ambarSuave);
    r++;
  }
  const ultima = Math.max(r - 1, FILA_ENCABEZADO);
  if (ultima > FILA_ENCABEZADO) estilizarCuerpo(ws, FILA_ENCABEZADO + 1, ultima, 1, columnas.length);
  ws.autoFilter = { from: { row: FILA_ENCABEZADO, column: 1 }, to: { row: ultima, column: columnas.length } };
  ws.views = [{ state: "frozen", xSplit: 0, ySplit: FILA_ENCABEZADO }];
  configurarImpresion(ws);
  return libroABuffer(wb);
}

/** Anexos que aún no están Conformes ni «No aplica». */
export async function generarPendientesXlsx(anexos: AnexoPendiente[], meta: { usuario: string; unidad: string }): Promise<Buffer> {
  const wb = nuevoLibro();
  const ws = wb.addWorksheet("Anexos pendientes");
  const columnas: { titulo: string; ancho: number }[] = [
    { titulo: "Sistema administrativo", ancho: 28 },
    { titulo: "N° anexo", ancho: 9 },
    { titulo: "Título del anexo", ancho: 44 },
    { titulo: "Unidad responsable", ancho: 34 },
    { titulo: "Estado de revisión", ancho: 16 },
    { titulo: "Profesional asignado", ancho: 26 },
    { titulo: "Fecha de revisión", ancho: 13 },
    { titulo: "Observaciones", ancho: 48 },
  ];
  ws.columns = columnas.map((c) => ({ width: c.ancho }));
  tituloHoja(
    ws,
    `Anexos pendientes de revisión – ${meta.unidad}`,
    `Anexos que aún no están Conformes ni «No aplica (justificado)»: ${anexos.length}. ${textoGenerado(meta.usuario)}`,
  );
  const enc = ws.getRow(FILA_ENCABEZADO);
  enc.values = columnas.map((c) => c.titulo);
  estilizarEncabezado(enc, 1, columnas.length);

  let r = FILA_ENCABEZADO + 1;
  for (const a of anexos) {
    const fila = ws.getRow(r);
    fila.values = [
      etiquetaSistema(a.sistema),
      a.numero,
      a.titulo,
      a.unidadResponsable,
      ETIQUETA_ESTADO_REVISION[a.estadoRevision],
      a.profesionalAsignado ?? "",
      fechaSolo(a.fechaRevision),
      a.observaciones ?? "",
    ];
    fila.getCell(7).numFmt = "dd/mm/yyyy";
    if (a.estadoRevision === "observado") fila.getCell(5).fill = relleno(ARGB.ambarSuave);
    r++;
  }
  const ultima = Math.max(r - 1, FILA_ENCABEZADO);
  if (ultima > FILA_ENCABEZADO) estilizarCuerpo(ws, FILA_ENCABEZADO + 1, ultima, 1, columnas.length);
  ws.autoFilter = { from: { row: FILA_ENCABEZADO, column: 1 }, to: { row: ultima, column: columnas.length } };
  ws.views = [{ state: "frozen", xSplit: 0, ySplit: FILA_ENCABEZADO }];
  configurarImpresion(ws);
  return libroABuffer(wb);
}
