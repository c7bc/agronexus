import type { Metadata } from "next";
import { Roboto, Open_Sans } from "next/font/google";
import "./globals.css";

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
  title: "AgroSync - Sua fazenda inteligente",
  description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma. Simplifique sua lavoura e aumente seus lucros com AgroSync.",
  keywords: "agricultura, gestão agrícola, irrigação inteligente, marketplace agro, tecnologia rural, fazenda digital",
  authors: [{ name: "AgroSync" }],
  creator: "AgroSync",
  publisher: "AgroSync",
  openGraph: {
    title: "AgroSync - Sua fazenda inteligente",
    description: "Gestão agrícola, irrigação inteligente e marketplace em uma única plataforma.",
    url: "https://agrosync.com.br",
    siteName: "AgroSync",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "AgroSync - Tecnologia para o agronegócio",
      },
    ],
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AgroSync - Sua fazenda inteligente",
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
        {/* <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" /> */}
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="manifest" href="/site.webmanifest" />
        {/* <meta name="theme-color" content="#2E7D32" /> */}
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        className={`${roboto.variable} ${openSans.variable} font-roboto antialiased`}
      >
        {children}
      </body>
    </html>
  );
}