import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { sistemaCatalogoSchema, configInscripcionSchema, type SistemaCatalogoInput } from "@/lib/validacion-admin";
import { actualizarSistema } from "@/server/services/catalogo-service";
import {
  ENLACE_CONSOLIDADO_POR_DEFECTO,
  guardarConfigInscripcion,
  obtenerConfigInscripcion,
} from "@/server/services/configuracion-service";
import { crearActor, reiniciarBD, sistema } from "./helpers";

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
    slug: s.slug,
    enlaceFormato: s.enlaceFormato,
    activo: s.activo,
    ...cambios,
  };
}

describe("Enlaces por sistema administrativo", () => {
  beforeEach(reiniciarBD);
  afterAll(() => prisma.$disconnect());

  it("normaliza el enlace de inscripción (minúsculas, sin tildes ni espacios)", async () => {
    const r = sistemaCatalogoSchema.safeParse({ ...(await datosSistema("SA-RRH")), slug: "  Recursos Humanos ñ " });
    expect(r.success).toBe(true);
    expect(r.data?.slug).toBe("recursos-humanos-n");
  });

  it("valida el enlace del formato de anexos (debe ser una dirección web completa)", async () => {
    const base = await datosSistema("SA-TES");
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "drive/archivo" }).success).toBe(false);
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "javascript:alert(1)" }).success).toBe(false);
    const ok = sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "https://drive.google.com/file/d/abc/view" });
    expect(ok.success && ok.data.enlaceFormato).toBe("https://drive.google.com/file/d/abc/view");
    expect(sistemaCatalogoSchema.safeParse({ ...base, enlaceFormato: "" }).data?.enlaceFormato).toBeNull();
  });

  it("guarda el enlace del formato y deja constancia en la auditoría", async () => {
    const admin = await crearActor("administrador");
    await actualizarSistema(admin, await datosSistema("SA-TES", { enlaceFormato: "https://drive.google.com/tesoreria" }));
    expect((await sistema("SA-TES")).enlaceFormato).toBe("https://drive.google.com/tesoreria");
    const log = await prisma.actividad.findFirstOrThrow({ where: { subjectType: "SistemaAdministrativo" }, orderBy: { id: "desc" } });
    expect(log.properties).toMatchObject({ attributes: { enlaceFormato: "https://drive.google.com/tesoreria" } });
  });

  it("no permite que dos sistemas compartan el mismo enlace de inscripción", async () => {
    const admin = await crearActor("administrador");
    await expect(actualizarSistema(admin, await datosSistema("SA-END", { slug: "tesoreria" }))).rejects.toMatchObject({
      code: "SLUG_DUPLICADO",
    });
    // Conservar el propio enlace sí está permitido
    await expect(actualizarSistema(admin, await datosSistema("SA-TES"))).resolves.toMatchObject({ slug: "tesoreria" });
  });

  it("solo el administrador edita los enlaces del catálogo", async () => {
    const operador = await crearActor("operador", ["SA-TES"]);
    await expect(actualizarSistema(operador, await datosSistema("SA-TES", { slug: "otro" }))).rejects.toThrow(/administrador/);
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
