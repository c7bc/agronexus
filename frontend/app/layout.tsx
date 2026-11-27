import type { Metadata, Viewport } from "next";
import "@fontsource-variable/roboto";
import "./globals.css";
import PWAInstaller from "@/components/pwa-installer";
import AppProviders from "@/lib/providers";

export const metadata: Metadata = {
  title: "AgroNexus - Sua fazenda inteligente",
  description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma. Simplifique sua lavoura e aumente seus lucros com AgroNexus.",
  keywords: "agricultura, gestão agrícola, irrigação inteligente, marketplace agro, tecnologia rural, fazenda digital",
  authors: [{ name: "AgroNexus" }],
  manifest: "/manifest.json",
  creator: "AgroNexus",
  publisher: "AgroNexus",
  openGraph: {
    title: "AgroNexus - Sua fazenda inteligente",
    description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma.",
    url: "https://agronexus.com.br",
    siteName: "AgroNexus",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "AgroNexus - Tecnologia para o agronegócio",
      },
    ],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AgroNexus - Sua fazenda inteligente",
    description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma.",
    images: ["/og-image.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "google-site-verification-code",
  },
};

export const viewport: Viewport = { themeColor: "#16a34a", width: "device-width", initialScale: 1 };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        <AppProviders>
          <PWAInstaller />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}