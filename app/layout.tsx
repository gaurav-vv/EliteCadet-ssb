import type { Metadata } from "next";
import { Geist, Geist_Mono, IBM_Plex_Mono, Inter, Merriweather } from "next/font/google";
import "./globals.css";
import { RecoveryLinkRedirect } from "@/components/auth/recovery-link-redirect";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Signed-in app type (2026-10-20, owner's reference site): serif headings,
// Inter for reading, a mono face for small section labels.
const serif = Merriweather({ variable: "--font-serif", subsets: ["latin"], weight: ["400", "700", "900"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-label", subsets: ["latin"], weight: ["500"] });

export const metadata: Metadata = {
  title: {
    default: "EliteCadet — SSB Preparation, AI Feedback & Mentor Guidance",
    template: "%s · EliteCadet",
  },
  description:
    "Prepare for the Services Selection Board with structured practice, AI-assisted feedback, mentor guidance and academy visibility.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} ${inter.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div className="ambient-wash" aria-hidden="true" />
        <RecoveryLinkRedirect />
        {children}
      </body>
    </html>
  );
}
