import { PrismaClient } from "@prisma/client";
import { normalizarMayus } from "./texto";

/**
 * RN-08 (equivalente a los mutators de Eloquent): estos campos se guardan
 * siempre en MAYÚSCULAS y sin espacios dobles, sin importar desde dónde se escriba.
 */
const CAMPOS_MAYUSCULAS: Record<string, string[]> = {
  Persona: ["codigoContraloria", "nombres", "apellidos"],
  Integrante: ["nombres", "apellidos"],
  SistemaAdministrativo: ["codigo"],
};

type Datos = Record<string, unknown>;

function normalizarDatos(datos: unknown, campos: string[]): unknown {
  if (!datos || typeof datos !== "object") return datos;
  if (Array.isArray(datos)) return datos.map((d) => normalizarDatos(d, campos));
  const salida: Datos = { ...(datos as Datos) };
  for (const campo of campos) {
    const valor = salida[campo];
    if (typeof valor === "string") {
      salida[campo] = normalizarMayus(valor);
    } else if (valor && typeof valor === "object" && typeof (valor as Datos).set === "string") {
      salida[campo] = { set: normalizarMayus((valor as Datos).set as string) };
    }
  }
  return salida;
}

function crearCliente() {
  const base = new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
  return base.$extends({
    name: "rn08-mayusculas",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const campos = CAMPOS_MAYUSCULAS[model];
          if (campos && args && typeof args === "object") {
            const a = args as Datos;
            if (
              ["create", "update", "createMany", "updateMany", "createManyAndReturn"].includes(operation) &&
              a.data
            ) {
              a.data = normalizarDatos(a.data, campos);
            }
            if (operation === "upsert") {
              a.create = normalizarDatos(a.create, campos);
              a.update = normalizarDatos(a.update, campos);
            }
          }
          return query(args);
        },
      },
    },
  });
}

export type Db = ReturnType<typeof crearCliente>;
/** Cliente dentro de prisma.$transaction(async (tx) => …) */
export type Tx = Omit<Db, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

const globalParaPrisma = globalThis as unknown as { prismaSiresa?: Db };

export const prisma: Db = globalParaPrisma.prismaSiresa ?? crearCliente();

if (process.env.NODE_ENV !== "production") globalParaPrisma.prismaSiresa = prisma;
