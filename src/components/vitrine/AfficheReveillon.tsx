import Image from "next/image";
import { REVEILLON } from "@/lib/evenement";
import { cn } from "@/lib/utils";

/**
 * Affiche officielle présentée en relief (perspective fixe, sans animation) :
 * cadre or, ombre portée et reflet de vernis. Un clic l'ouvre en grand.
 * « face » : légèrement basculée vers l'arrière, pour une mise en page centrée.
 */
export function AfficheReveillon({
  className,
  variante = "relief",
  sizes = "(min-width: 1024px) 26rem, 80vw",
}: {
  className?: string;
  variante?: "relief" | "face";
  sizes?: string;
}) {
  const { affiche } = REVEILLON;
  return (
    <figure className={cn("vt-affiche", variante === "face" && "vt-affiche--face", className)}>
      <a href={affiche.src} target="_blank" rel="noopener" className="vt-affiche__cadre" aria-label="Voir l'affiche en grand">
        <Image
          src={affiche.src}
          alt={affiche.alt}
          width={affiche.largeur}
          height={affiche.hauteur}
          sizes={sizes}
          quality={90}
          priority
          className="vt-affiche__image"
        />
        <span className="vt-affiche__vernis" aria-hidden="true" />
      </a>
      <span className="vt-affiche__ombre" aria-hidden="true" />
    </figure>
  );
}
