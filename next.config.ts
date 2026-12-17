import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pas de pastille Next.js en bas de l'écran pendant le développement local
  // (les erreurs restent affichées).
  devIndicators: false,
};

export default nextConfig;
