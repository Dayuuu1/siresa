import { execSync } from "node:child_process";

/** Recrea el esquema de la base de pruebas (equivalente a migrate:fresh) una vez por ejecución. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/test/i.test(url)) throw new Error("TEST_DATABASE_URL inválida");
  execSync("npx prisma migrate reset --force --skip-seed --skip-generate", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
