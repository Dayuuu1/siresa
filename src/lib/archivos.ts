import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ErrorNegocio } from "./errores";

export const MAX_PDF_BYTES = 5 * 1024 * 1024;

export type ArchivoSubido = { nombre: string; bytes: Buffer };

function raiz(): string {
  return path.resolve(process.env.STORAGE_DIR || "./storage");
}

/** Evita rutas fuera de la carpeta de almacenamiento (path traversal). */
function rutaSegura(relativa: string): string {
  const base = raiz();
  const absoluta = path.resolve(base, relativa);
  if (!absoluta.startsWith(base + path.sep)) throw new Error("Ruta de archivo no permitida");
  return absoluta;
}

/** PDF de designación: máx. 5 MB y firma %PDF. */
export function validarPdf(archivo: ArchivoSubido): void {
  if (archivo.bytes.length === 0) throw new ErrorNegocio("El archivo está vacío.", "ARCHIVO_INVALIDO");
  if (archivo.bytes.length > MAX_PDF_BYTES) {
    throw new ErrorNegocio("El PDF de designación no debe superar 5 MB.", "ARCHIVO_INVALIDO");
  }
  if (archivo.bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new ErrorNegocio("El archivo de designación debe ser un PDF válido.", "ARCHIVO_INVALIDO");
  }
}

/** Convierte el File de un FormData en ArchivoSubido (o null si no se adjuntó). */
export async function archivoDesdeFormData(valor: FormDataEntryValue | null): Promise<ArchivoSubido | null> {
  if (!valor || typeof valor === "string" || valor.size === 0) return null;
  if (valor.size > MAX_PDF_BYTES) throw new ErrorNegocio("El PDF de designación no debe superar 5 MB.", "ARCHIVO_INVALIDO");
  return { nombre: valor.name, bytes: Buffer.from(await valor.arrayBuffer()) };
}

export async function guardarPdfDesignacion(archivo: ArchivoSubido): Promise<string> {
  validarPdf(archivo);
  const anio = new Date().getFullYear().toString();
  const relativa = path.posix.join("designaciones", anio, `${randomUUID()}.pdf`);
  const absoluta = rutaSegura(relativa);
  await mkdir(path.dirname(absoluta), { recursive: true });
  await writeFile(absoluta, archivo.bytes);
  return relativa;
}

export async function leerArchivo(relativa: string): Promise<Buffer> {
  return readFile(rutaSegura(relativa));
}

export async function eliminarArchivo(relativa: string | null | undefined): Promise<void> {
  if (!relativa) return;
  try {
    await unlink(rutaSegura(relativa));
  } catch {
    // ya no existe: nada que hacer
  }
}
