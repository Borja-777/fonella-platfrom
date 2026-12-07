import type { Metadata } from "next";
import { Sacramento } from "next/font/google";
import "./globals.css";

const fuenteBienvenida = Sacramento({
  subsets: ["latin", "latin-ext"],
  weight: ["400"],
  variable: "--font-bienvenida",
});

export const metadata: Metadata = {
  title: "FONELLA | Centro Integral de FonoaudiologÃ­a",
  description:
    "Plataforma clÃ­nica y administrativa de Fonella - Dra. BÃ¡rbara Ccucho Delgado.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" className={fuenteBienvenida.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('fonella_tema')||'claro';var d=t==='oscuro'||(t==='sistema'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');document.documentElement.dataset.tema=t;}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-fonella-fondo text-gray-800 antialiased selection:bg-fonella-turquesa selection:text-white transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}

