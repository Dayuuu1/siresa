import { fileURLToPath } from "node:url";
import { config as cargarEnv } from "dotenv";
import { defineConfig } from "vitest/config";

cargarEnv();


const urlPruebas = process.env.TEST_DATABASE_URL;
if (!urlPruebas || !/test/i.test(urlPruebas) || urlPruebas === process.env.DATABASE_URL) {
  throw new Error("Defina TEST_DATABASE_URL (una base distinta, cuyo nombre contenga «test») para ejecutar las pruebas.");
}

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    env: {
      DATABASE_URL: urlPruebas,
      STORAGE_DIR: "./.storage-test",
      SESSION_SECRET: "clave-de-pruebas-solo-para-vitest-0123456789",
      SEED_ADMIN_PASSWORD: "Pruebas#2026",
      TZ: "America/Lima",
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
