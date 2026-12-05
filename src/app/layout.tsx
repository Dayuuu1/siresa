import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

// Se descarga en la compilación y se sirve desde el propio servidor (sin llamadas a Google desde el navegador).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Rendición de Cuentas y Transferencia · GOREMAD",
    template: "%s · Rendición de Cuentas y Transferencia",
  },
  description:
    "Rendición de Cuentas y Transferencia – Sección I: Sistemas Administrativos. Gobierno Regional Madre de Dios.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-PE" className={`h-full ${inter.variable}`}>
      <body className="min-h-full">
        {children}
        <Toaster richColors position="top-right" closeButton toastOptions={{ style: { fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
