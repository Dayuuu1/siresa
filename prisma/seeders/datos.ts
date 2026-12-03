import type { RolAsignacion } from "@prisma/client";
import rct from "./rct-goremad.json";

/**
 * Datos del archivo «Consolidado anexos RCT por sistema administrativo GOREMAD.xlsx»
 * (hojas Resumen, Consolidado y Registro de integrantes), extraídos a rct-goremad.json.
 */
export const RCT = rct as {
  fuente: string;
  sistemas: {
    numero: number;
    nombre: string;
    denominacion: string;
    enteRector: string;
    archivoFuente: string;
    unidadResponsable: string;
    dependeDe: string;
  }[];
  anexos: {
    orden: number;
    sistemaNumero: number;
    numero: string;
    titulo: string;
    informacion: string;
    fuente: string;
    baseNormativa: string;
    enteRector: string;
    unidadResponsable: string;
    unidadesAportan: string;
    criterio: string;
    estado: string;
    profesional: string;
    observaciones: string;
    cupos: number;
  }[];
};

/** Código e ícono (Heroicons) por número de sistema. */
export const CODIGO_E_ICONO: Record<number, { codigo: string; icono: string }> = {
  1: { codigo: "SA-PLA", icono: "clipboard-document-list" },
  2: { codigo: "SA-PRE", icono: "calculator" },
  3: { codigo: "SA-INV", icono: "presentation-chart-line" },
  4: { codigo: "SA-CON", icono: "briefcase" },
  5: { codigo: "SA-TES", icono: "banknotes" },
  6: { codigo: "SA-END", icono: "credit-card" },
  7: { codigo: "SA-ABA", icono: "truck" },
  8: { codigo: "SA-RRH", icono: "user-group" },
  9: { codigo: "SA-CTR", icono: "check-circle" },
  10: { codigo: "SA-MOD", icono: "building-office-2" },
  11: { codigo: "SA-DJE", icono: "scale" },
};

/** Responsables registrados en la plataforma de la Contraloría. */
export const PERSONAS = [
  { codigoContraloria: "EA1283", nombres: "RICARDO YURI", apellidos: "HERMOZA PEREZ" },
  { codigoContraloria: "E45406", nombres: "JOHN", apellidos: "BARRA CHIPANA" },
  { codigoContraloria: "EA6173", nombres: "FREDDY DAVID", apellidos: "PUMASUPA LEZAMA" },
  { codigoContraloria: "EE3373", nombres: "ZORAIDA ALCIRA", apellidos: "AUCCA SAIRE" },
  { codigoContraloria: "EE7257", nombres: "OSHIN", apellidos: "IBARRA SUPANTA" },
  { codigoContraloria: "EC6995", nombres: "NESTOR MODESTO", apellidos: "MAMANI TITI" },
  { codigoContraloria: "EA5749", nombres: "JOSE LUIS", apellidos: "LUQUE TITO" },
  { codigoContraloria: "E02148", nombres: "RENE WILS", apellidos: "QUISPE VELASQUEZ" },
  { codigoContraloria: "EE0555", nombres: "MAURO GERARDO", apellidos: "CHURATA HUMPIRI" },
] as const;

/** sistema (código) → [persona (código), rol] */
export const RESPONSABLES: Record<string, [string, RolAsignacion]> = {
  "SA-PLA": ["EA1283", "principal"],
  "SA-PRE": ["E45406", "principal"],
  "SA-INV": ["EA6173", "principal"],
  "SA-CON": ["EE3373", "principal"],
  "SA-TES": ["EE7257", "principal"],
  "SA-END": ["EE7257", "principal"],
  "SA-ABA": ["EC6995", "principal"],
  "SA-RRH": ["EA5749", "principal"],
  "SA-CTR": ["E02148", "principal"],
  "SA-MOD": ["EA1283", "principal"],
  "SA-DJE": ["EE0555", "principal"],
};

export const ADMIN_EMAIL = "admin@goremad.gob.pe";
