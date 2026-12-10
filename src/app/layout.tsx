import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Pwa } from "@/components/pwa";

const interTight = Inter_Tight({ variable: "--font-inter-tight", subsets: ["latin"], weight: ["500", "600", "700"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: "Actionbox: burn the backlog, not the chat",
  description: "Every to-do from every app, as an interface you can act on. Built with OpenUI and Composio on AWS Amplify.",
  applicationName: "Actionbox",
  appleWebApp: { capable: true, title: "Actionbox", statusBarStyle: "default" },
  icons: { icon: "/icons/mark.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#ebe9e9",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

// Applies the saved theme (system / light / dark) before paint.
const themeScript = `try{var t=localStorage.getItem("ab-theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${interTight.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {children}
        <Pwa />
      </body>
    </html>
  );
}
