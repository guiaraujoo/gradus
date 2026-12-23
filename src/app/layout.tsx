import type { Metadata, Viewport } from "next";
import { Anton, Inter } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { ThemeScript } from "@/components/theme-script";
import "./globals.css";

const anton = Anton({
  variable: "--font-anton",
  weight: "400",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Gradus",
    // A aba do navegador mostra só o nome do app, em qualquer página.
    template: "Gradus",
  },
  description: "Registre seus treinos e acompanhe sua progressão de carga.",
  applicationName: "Gradus",
  appleWebApp: {
    capable: true,
    title: "Gradus",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#171717",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${anton.variable} ${inter.variable} h-full antialiased`}
      // O script do tema muda data-theme antes da hidratação
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-full bg-ink font-sans text-paper">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
