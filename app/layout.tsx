import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Geist_Mono, Prompt } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import {
  LoadingProvider,
  AuthLoadingProvider,
} from "@/components/loading_screen";
import { NotificationProvider } from "@/context/NotificationContext";
import { WarehouseAccountProvider } from "@/context/WarehouseAccountContext";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const prompt = Prompt({
  weight: ["300", "400", "500", "600", "700", "800"],
  subsets: ["thai", "latin"],
  variable: "--font-prompt",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#2C2C2C" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

const ICON_URL = "/assets/dawh_light1024logo.png";

export const metadata: Metadata = {
  title: {
    default: "dawh | Workspace",
    template: "dawh | %s",
  },
  description: "dawh Enterprise Operations & Management Platform",
  icons: {
    icon: [
      {
        url: ICON_URL,
        sizes: "any",
        type: "image/png",
      },
      {
        url: "/assets/dawh_light1024logo.png",
        sizes: "any",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: ICON_URL,
        sizes: "180x180",
        type: "image/png",
      },
    ],
    shortcut: [ICON_URL],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "dawh",
  },
  formatDetection: {
    telephone: false,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get("dawh_theme")?.value;
  const initialTheme = savedTheme === "light" ? "light" : "dark";

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      data-theme={initialTheme}
      className={`${geistMono.variable} ${prompt.variable} h-full antialiased ${initialTheme}`}
    >
      <head>
        <link rel="icon" href={ICON_URL} sizes="any" type="image/png" />
        <link rel="shortcut icon" href={ICON_URL} />
        <link rel="apple-touch-icon" href={ICON_URL} />
        <link
          rel="preload"
          href="/assets/dawh_longnospace_logo.png"
          as="image"
          type="image/png"
        />
        <title>dawh</title>
      </head>
      <body className={`min-h-full flex flex-col bg-[#2C2C2C] text-white antialiased transition-colors duration-300 ${initialTheme}-theme`}>
        <ThemeProvider initialTheme={initialTheme}>
          <LoadingProvider>
            <NotificationProvider>
              <AuthLoadingProvider>
                <WarehouseAccountProvider>{children}</WarehouseAccountProvider>
              </AuthLoadingProvider>
            </NotificationProvider>
          </LoadingProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
