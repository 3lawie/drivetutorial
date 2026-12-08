import "~/styles/globals.css";
import { type Metadata } from "next";
import { Inter } from "next/font/google";
import { ClerkProvider } from '@clerk/nextjs';
import { PostHogProvider } from "./_providers/posthog-provider";
import { Toaster } from "sonner";
import { NavigationProgress } from "~/components/navigation-progress";

// Self-hosted at build time and served from our own origin, so the font needs no
// connection to fonts.googleapis.com / fonts.gstatic.com. `display: swap` lets
// text paint in the fallback immediately rather than blocking on the font file.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://drivetutorialfst.netlify.app"),
  title: "Drive Tutorial",
  description: "A Google Drive style file manager. Folders, uploads and fast navigation.",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon.svg", type: "image/svg+xml" }],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Drive Tutorial",
    title: "Drive Tutorial",
    description: "A Google Drive style file manager. Folders, uploads and fast navigation.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Drive Tutorial" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
};

export default function RootLayout({
  children,
}: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      {/* MUST be lowercase html and body */}
      <html lang="en" className={inter.variable} suppressHydrationWarning>
        <body suppressHydrationWarning>
          <NavigationProgress />
          <PostHogProvider>
            {children}
          </PostHogProvider>
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "hsl(225 10% 14%)",
                border: "1px solid hsl(225 10% 20%)",
                color: "hsl(0 0% 85%)",
              },
            }}
          />
        </body>
      </html>
    </ClerkProvider>
  );
}