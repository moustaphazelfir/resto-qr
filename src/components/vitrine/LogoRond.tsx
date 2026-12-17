import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo officiel du NOX (médaillon taupe, lettres sable), détouré en rond
 * dans public/img/logo-nox.png. `taille` en pixels CSS.
 */
export function LogoRond({
  taille,
  nom = "NOX",
  className,
  prioritaire,
}: {
  taille: number;
  nom?: string;
  className?: string;
  prioritaire?: boolean;
}) {
  return (
    <Image
      src="/img/logo-nox.png"
      alt={`${nom} — bar lounge, tapas, braséro, brunch`}
      width={taille}
      height={taille}
      priority={prioritaire}
      className={cn("vt-logo-rond", className)}
    />
  );
}
