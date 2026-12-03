import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { ejecutarSeeders } from "./seeders";

ejecutarSeeders(prisma, { log: (m) => console.log(`  ✔ ${m}`) })
  .then(() => console.log("Seed completado."))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
