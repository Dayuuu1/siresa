/** RN-08: MAYÚSCULAS y sin espacios dobles. */
export function normalizarMayus(valor: string): string {
  return valor.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleUpperCase("es-PE");
}

/** Recorta y colapsa espacios; cadena vacía → null. */
export function limpiarTexto(valor: string | null | undefined): string | null {
  if (valor == null) return null;
  const t = valor.replace(/\s+/g, " ").trim();
  return t.length ? t : null;
}

/** Para búsquedas: sin tildes y en mayúsculas. */
export function sinTildes(valor: string): string {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Segmento de URL: «Recursos Humanos» → «recursos-humanos». */
export function slugificar(valor: string): string {
  return sinTildes(valor)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
