import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Manrope } from "next/font/google";
import { GlobalLayer } from "@/components/global/GlobalLayer";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["SOFT", "opsz"],
});
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://zavora.id"),
  title: {
    default: "Zavora: Tempat kreator Indonesia berkarya, bertemu, dan tumbuh",
    template: "%s · Zavora",
  },
  description:
    "Media sosial yang dibangun untuk kreator, bukan untuk algoritma. Pamerkan karya dan prosesnya, temukan Crew lintas disiplin, ikut Jam, belajar, dan temukan peluang.",
  openGraph: { siteName: "Zavora", locale: "id_ID", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#08060f" },
  ],
};

/**
 * Sebelum paint pertama (tanpa kedip): terapkan tema tersimpan, atau setelan OS
 * bila belum memilih, dan sidebar yang diperkecil (lihat .side-* di globals.css).
 */
const themeScript = `try{var t=localStorage.getItem('zavora-theme');if(t!=='dark'&&t!=='light')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;if(localStorage.getItem('zavora-sidebar')==='mini')document.documentElement.dataset.sidebar='mini'}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      data-theme="light"
      suppressHydrationWarning
      className={`${manrope.variable} ${fraunces.variable} ${mono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#konten"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent"
        >
          Lompat ke konten
        </a>
        {children}
        <GlobalLayer />
      </body>
    </html>
  );
}
