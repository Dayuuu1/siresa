import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App interna: todas las páginas dependen del usuario en sesión, se renderizan por solicitud.
  output: "standalone",
  serverExternalPackages: ["@prisma/client", "exceljs", "jspdf", "jspdf-autotable", "bcryptjs"],
  experimental: {
    // Habilita forbidden() → respuesta 403 con app/forbidden.tsx
    authInterrupts: true,
    serverActions: {
      // PDF de designación (máx. 5 MB) + campos del formulario
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
