import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  configInscripcionSchema,
  sistemaCatalogoSchema,
  unidadCatalogoSchema,
  type SistemaCatalogoInput,
  type UnidadCatalogoInput,
} from "@/lib/validacion-admin";
import { actualizarSistema, actualizarUnidad } from "@/server/services/catalogo-service";
import {
  ENLACE_CONSOLIDADO_POR_DEFECTO,
  guardarConfigInscripcion,
  obtenerConfigInscripcion,
} from "@/server/services/configuracion-service";
import { crearActor, reiniciarBD, sistema, unidad } from "./helpers";

/** Datos del formulario «Editar sistema» a partir del registro actual. */
async function datosSistema(codigo: string, cambios: Partial<SistemaCatalogoInput> = {}): Promise<SistemaCatalogoInput> {
  const s = await sistema(codigo);
  return {
    id: s.id,
    nombre: s.nombre,
    denominacion: s.denominacion,
    enteRector: s.enteRector,
    archivoFuente: s.archivoFuente,
    unidadResponsable: s.unidadResponsable,
    dependeDe: s.dependeDe,
    icono: s.icono,
    enlaceFormato: s.enlaceFormato,
    activo: s.activo,
    ...cambios,
  };
}

/** Datos del formulario «Editar unidad ejecutora». */
async function datosUnidad(slug: string, cambios: Partial<UnidadCatalogoInput> = {}): Promise<UnidadCatalogoInput> {
  const u = await unidad(slug);
  return {
    id: u.id,
    nombre: u.nombre,
    nombreCorto: u.nombreCorto,
    codigo: u.codigo,
    slug: u.slug,
    titular: u.titular,
    cargoTitular: u.cargoTitular,
    activo: u.activo,
    ...cambios,
  };
}

describe("Enlaces por unidad ejecutora", () => {
  beforeEach(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  it("normaliza el enlace de inscripción de la UE (minúsculas, sin tildes ni espacios)", async () => {
    const r = unidadCatalogoSchema.safeParse({ ...(await datosUnidad("salud")), slug: "  Salud Madre de Dios ñ " });
    expect(r.success).toBe(true);
    expect(r.data?.slug).toBe("salud-madre-de-dios-n");
  });

  it("no permite que dos unidades ejecutoras compartan el mismo enlace", async () => {
    const admin = await crearActor("administrador");
    await expect(actualizarUnidad(admin, await datosUnidad("agraria", { slug: "salud" }))).rejects.toMatchObject({
      code: "SLUG_DUPLICADO",
    });
    // Conservar el propio enlace sí está permitido; el cambio queda en la auditoría
    await actualizarUnidad(admin, await datosUnidad("salud", { codigo: "879", titular: "NUEVO TITULAR" }));
    expect((await unidad("salud")).titular).toBe("NUEVO TITULAR");
    const log = await prisma.actividad.findFirstOrThrow({ where: { subjectType: "UnidadEjecutora" }, orderBy: { id: "desc" } });
    expect(log.properties).toMatchObject({ attributes: { titular: "NUEVO TITULAR" } });
  });

  it("solo el administrador edita las unidades ejecutoras y el catálogo", async () => {
    const operador = await crearActor("operador", ["SA-TES"]);
    await expect(actualizarUnidad(operador, await datosUnidad("salud", { titular: "X" }))).rejects.toThrow(/administrador/);
    await expect(actualizarSistema(operador, await datosSistema("SA-TES"))).rejects.toThrow(/administrador/);
  });

  it("valida y guarda el enlace del formato de anexos del sistema", async () => {
    const admin = await crearActor("administrador");
    const base = await datosSistema("SA-TES");
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "drive/archivo" }).success).toBe(false);
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "javascript:alert(1)" }).success).toBe(false);
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "" }).data?.enlaceFormato).toBeNull();
    await actualizarSistema(admin, { ...base, enlaceFormato: "https://drive.google.com/tesoreria" });
    expect((await sistema("SA-TES")).enlaceFormato).toBe("https://drive.google.com/tesoreria");
  });

  it("enlace al consolidado: por defecto el anterior; vacío lo oculta; omitido lo conserva", async () => {
    const admin = await crearActor("administrador");
    expect((await obtenerConfigInscripcion()).enlaceConsolidado).toBe(ENLACE_CONSOLIDADO_POR_DEFECTO);

    const v2 = "https://docs.google.com/spreadsheets/d/consolidado-v2";
    await guardarConfigInscripcion(admin, { abierta: true, fechaCierre: null, mensaje: "", enlaceConsolidado: v2 });
    await guardarConfigInscripcion(admin, { abierta: true, fechaCierre: null, mensaje: "" });
    expect((await obtenerConfigInscripcion()).enlaceConsolidado).toBe(v2);

    const vacio = configInscripcionSchema.parse({ abierta: true, fechaCierre: "", mensaje: "", enlaceConsolidado: "" });
    await guardarConfigInscripcion(admin, vacio);
    expect((await obtenerConfigInscripcion()).enlaceConsolidado).toBeNull();
  });
});
