import type { Metadata, Viewport } from "next";
import { EntreeApp } from "@/components/entree/EntreeApp";

export const metadata: Metadata = {
  title: "Entrée — Réveillon 2027",
  robots: { index: false, follow: false },
  // Le lien contient un secret : il ne doit jamais partir vers un autre site.
  referrer: "no-referrer",
};

export const viewport: Viewport = { themeColor: "#0c0a08" };

/** Fiche du gardien : lien secret + code PIN (voir src/lib/entree.ts). */
export default async function PageEntree({ params }: { params: Promise<{ jeton: string }> }) {
  const { jeton } = await params;
  return <EntreeApp jeton={jeton} />;
}
