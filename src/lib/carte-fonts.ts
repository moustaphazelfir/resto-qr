import { Bodoni_Moda, Jost } from "next/font/google";

/** Polices de la carte publique, partagées avec l'aperçu de l'éditeur. */
export const carteDisplay = Bodoni_Moda({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const carteBody = Jost({
  subsets: ["latin"],
  variable: "--font-body",
  weight: ["300", "400", "500", "600"],
  display: "swap",
});

export const carteFontClasses = `${carteDisplay.variable} ${carteBody.variable}`;
