import type { Metadata } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Rendición de Cuentas y Transferencia · GOREMAD",
    template: "%s · Rendición de Cuentas y Transferencia",
  },
  description:
    "Rendición de Cuentas y Transferencia – Sección I: Sistemas Administrativos. Gobierno Regional Madre de Dios.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PE" className="h-full">
      <body className="min-h-full">
        {children}
        <Toaster richColors position="top-right" closeButton />
      </body>
    </html>
  );
}
