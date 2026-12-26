import { ThemeProvider } from '@/components/ThemeProvider';
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Meso & Diet — Training Blocks & Precision Diet",
    template: "%s | Meso & Diet",
  },
  description:
    "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
  applicationName: "Meso & Diet",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Meso & Diet",
  },
  openGraph: {
    title: "Meso & Diet",
    description:
      "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
    url: "https://www.mesoanddiet.com",
    siteName: "Meso & Diet",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Meso & Diet",
    description:
      "Mesocycle programming meets macro tracking. Methodology built by Ryan Haque.",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html suppressHydrationWarning lang="en" className="dark">
      <head><script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("meso_theme")||"dark";document.documentElement.dataset.theme=t;document.documentElement.classList.add(t);}catch(e){}` }} /></head>
      <body className="min-h-dvh bg-zinc-950 text-zinc-100 antialiased pb-[env(safe-area-inset-bottom)]">
        <ThemeProvider>{children}</ThemeProvider>
        <footer className="border-t border-zinc-800/80 px-4 py-6 text-center text-xs text-zinc-400">
          Meso &amp; Diet — Mesocycle Programming Meets Macro Tracking ·
          Methodology built by Ryan Haque
        </footer>
      </body>
    </html>
  );
}
