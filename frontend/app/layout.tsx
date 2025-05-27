import type { Metadata } from "next";
import { Roboto, Open_Sans } from "next/font/google";
import "./globals.css";
import PWAInstaller from "@/components/pwa-installer";
import AppProviders from "@/lib/providers";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["300", "400", "500", "700", "900"],
});

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "AgroNexus - Sua fazenda inteligente",
  description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma. Simplifique sua lavoura e aumente seus lucros com AgroNexus.",
  keywords: "agricultura, gestão agrícola, irrigação inteligente, marketplace agro, tecnologia rural, fazenda digital",
  authors: [{ name: "AgroNexus" }],
  manifest: "/manifest.json",
  themeColor: "#16a34a",
  viewport: {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
  },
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="icon" href="/favicon.ico" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#16a34a" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        className={`${roboto.variable} ${openSans.variable} font-roboto antialiased`}
      >
        <AppProviders>
          <PWAInstaller />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}