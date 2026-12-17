import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pas de pastille Next.js en bas de l'écran pendant le développement local
  // (les erreurs restent affichées).
  devIndicators: false,
  // 90 : affiche du Réveillon (beaucoup de petit texte, à garder net).
  images: { qualities: [75, 90] },
};

export default nextConfig;
