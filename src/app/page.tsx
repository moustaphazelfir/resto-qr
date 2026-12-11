import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, Phone, UserRound } from "lucide-react";
import { carteFontClasses } from "@/lib/carte-fonts";
import { chargerVitrine, decouperAdresse, lienItineraire, lienTelephone, telephoneAffiche } from "@/lib/vitrine";
import { REVEILLON, reveillonVisible } from "@/lib/evenement";
import { prixAffiche } from "@/lib/format";
import { LogoNox } from "@/components/vitrine/Logo";
import { Decompte } from "@/components/vitrine/Decompte";
import "./vitrine.css";

// Les informations viennent de l'admin : rafraîchies sans redéploiement.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const v = await chargerVitrine();
  const { ville } = decouperAdresse(v.adresse);
  return {
    title: `${v.nom} — ${v.signature}${ville ? ` à ${ville}` : ""}`,
    description: `${v.nom}, ${v.signature.toLowerCase()}. ${v.adresse}. Consultez la carte et réservez vos soirées.`,
  };
}

export default async function Vitrine() {
  const v = await chargerVitrine();
  const { rue, ville, codeVille } = decouperAdresse(v.adresse);
  const avecReveillon = reveillonVisible();
  const { date } = REVEILLON;

  return (
    <div className={`vt ${carteFontClasses}`}>
      {/* =============================== HÉROS =============================== */}
      <header className="vt-heros">
        <nav className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Navigation principale">
          <Link href="/" className="text-2xl" aria-label={`${v.nom}, accueil`}>
            <LogoNox nom={v.nom} />
          </Link>
          <div className="flex items-center gap-4 sm:gap-7">
            {v.carte && (
              <a href="#carte" className="vt-nav-lien hidden sm:block">
                La carte
              </a>
            )}
            <a href="#venir" className="vt-nav-lien hidden sm:block">
              Nous trouver
            </a>
            <Link href="/login" className="vt-nav-lien inline-flex items-center gap-2" aria-label="Espace gérant">
              <UserRound className="size-[18px]" aria-hidden="true" />
              <span className="hidden md:inline">Espace gérant</span>
            </Link>
            {avecReveillon && (
              <Link href={REVEILLON.lien} className="vt-bouton vt-bouton--contour vt-bouton--petit">
                Réveillon
              </Link>
            )}
          </div>
        </nav>

        <div className="mx-auto max-w-3xl px-5 pb-20 pt-14 text-center sm:px-8 sm:pb-28 sm:pt-20">
          {ville && (
            <p className="vt-traits vt-entree text-sm text-[var(--fumee)]" style={{ "--i": 0 } as React.CSSProperties}>
              {ville}
            </p>
          )}
          <h1 className="vt-entree mt-6" style={{ "--i": 1 } as React.CSSProperties}>
            <LogoNox nom={v.nom} className="vt-enseigne" />
          </h1>
          <p className="vt-baseline vt-entree mt-6 uppercase" style={{ "--i": 2 } as React.CSSProperties}>
            {v.signature}
          </p>

          <nav className="mx-auto mt-14 max-w-xl text-left sm:mt-16" aria-label="Accès rapides">
            {avecReveillon && (
              <Link href={REVEILLON.lien} className="vt-ligne vt-entree" style={{ "--i": 3 } as React.CSSProperties}>
                <span className="vt-ligne__nom">
                  {REVEILLON.theme}, le {date.jour} {date.mois}
                </span>
                <span className="vt-ligne__filet" aria-hidden="true" />
                <span className="vt-ligne__action">
                  Réserver <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            )}
            {v.carte && (
              <a href={v.carte.url} className="vt-ligne vt-entree" style={{ "--i": 4 } as React.CSSProperties}>
                <span className="vt-ligne__nom">La carte des boissons</span>
                <span className="vt-ligne__filet" aria-hidden="true" />
                <span className="vt-ligne__action">
                  Consulter <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </a>
            )}
            <a
              href={lienItineraire(v.adresse)}
              target="_blank"
              rel="noopener noreferrer"
              className="vt-ligne vt-entree"
              style={{ "--i": 5 } as React.CSSProperties}
            >
              <span className="vt-ligne__nom">{rue}</span>
              <span className="vt-ligne__filet" aria-hidden="true" />
              <span className="vt-ligne__action">
                Itinéraire <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </a>
          </nav>
        </div>
      </header>

      <main>
        {/* ============================= RÉVEILLON ============================= */}
        {avecReveillon && (
          <section id="reveillon" aria-labelledby="titre-reveillon" className="border-t border-[var(--filet-or)]">
            <div className="mx-auto grid max-w-6xl gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-20">
              <div>
                <p className="text-sm font-medium text-[var(--or)]">
                  {date.jourSemaine} {date.jour} {date.mois} {date.annee}
                </p>
                <h2 id="titre-reveillon" className="vt-display vt-or vt-titre-evenement mt-4 font-semibold">
                  {REVEILLON.titre}
                </h2>
                <p className="vt-display mt-4 text-2xl italic text-[var(--ivoire)] sm:text-[1.75rem]">
                  {REVEILLON.theme}, en {REVEILLON.dressCode.toLowerCase()}
                </p>
                <p className="mt-6 max-w-lg text-[1.0625rem] font-light leading-relaxed text-[var(--fumee)]">
                  {REVEILLON.accroche}
                </p>

                <ol className="vt-programme mt-12" aria-label="Programme de la soirée">
                  {REVEILLON.programme.map((etape) => (
                    <li key={etape.heure} data-temps-fort={etape.heure === "Minuit"}>
                      <p className="vt-display text-lg text-[var(--or-clair)]">{etape.heure}</p>
                      <p className="mt-0.5 text-[0.9375rem] text-[var(--ivoire)]">{etape.titre}</p>
                    </li>
                  ))}
                </ol>
              </div>

              {/* ---- Billet : tarifs + réservation ---- */}
              <div className="vt-billet self-start">
                <div className="vt-billet__talon px-7 pb-6 pt-7">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="vt-display text-xl font-semibold">Billetterie</p>
                    <Decompte cible={REVEILLON.minuit} className="text-sm text-[var(--taupe)]" />
                  </div>
                  <p className="mt-1 text-sm text-[var(--taupe)]">{REVEILLON.inclus}.</p>
                </div>

                <div className="px-7 pb-7 pt-8">
                  <ul className="space-y-5">
                    {REVEILLON.tarifs.map((t) => (
                      <li key={t.nom} className={t.enLigne ? "" : "opacity-60"}>
                        <div className="vt-tarif">
                          <span className="vt-tarif__nom">{t.nom}</span>
                          <span className="vt-tarif__filet" aria-hidden="true" />
                          <span className="vt-tarif__prix">{prixAffiche(t.prix)}</span>
                        </div>
                        {(t.detail || !t.enLigne) && (
                          <p className="vt-tarif__detail">{t.detail ?? "Le soir même, à l'entrée."}</p>
                        )}
                      </li>
                    ))}
                  </ul>

                  <Link href={REVEILLON.lien} className="vt-bouton vt-bouton--noir mt-8 w-full">
                    Réserver mon billet <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                  <p className="mt-4 text-center text-[0.8125rem] leading-relaxed text-[var(--taupe)]">
                    Votre billet vous est envoyé par email, avec un QR code à présenter à l&apos;entrée.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================== LA CARTE ============================== */}
        {v.carte && (
          <section id="carte" aria-labelledby="titre-carte" className="vt-sable">
            <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-20">
              <div>
                <h2 id="titre-carte" className="vt-display text-4xl font-medium sm:text-5xl">
                  La carte
                </h2>
                <p className="mt-5 text-[1.0625rem] font-light leading-relaxed text-[var(--taupe)]">
                  {`${v.carte.nbArticles} références en ${v.carte.categories.length} catégories, avec leurs prix. `}
                  C&apos;est la même carte que celle des QR codes posés sur les tables, toujours à jour.
                </p>
                <a href={v.carte.url} className="vt-bouton vt-bouton--noir mt-8">
                  Ouvrir la carte <ArrowRight className="size-4" aria-hidden="true" />
                </a>
              </div>

              <nav aria-label="Catégories de la carte">
                {v.carte.categories.map((c) => (
                  <a key={c.id} href={v.carte!.url} className="vt-ligne">
                    <span className="vt-ligne__nom">{c.nom}</span>
                    <span className="vt-ligne__filet" aria-hidden="true" />
                    <span className="vt-ligne__action">{c.nbArticles}</span>
                  </a>
                ))}
              </nav>
            </div>
          </section>
        )}

        {/* ============================ NOUS TROUVER ============================ */}
        <section id="venir" aria-labelledby="titre-venir" className="border-b border-[var(--filet-or)]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-24 md:grid-cols-2 md:items-end">
            <div>
              <h2 id="titre-venir" className="text-sm font-medium text-[var(--or)]">
                Nous trouver
              </h2>
              <address className="vt-display mt-4 text-3xl not-italic leading-tight sm:text-4xl">
                <span className="block">{rue}</span>
                {codeVille && <span className="block">{codeVille}</span>}
              </address>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <a href={lienItineraire(v.adresse)} target="_blank" rel="noopener noreferrer" className="vt-bouton vt-bouton--contour">
                <MapPin className="size-4" aria-hidden="true" /> Itinéraire
              </a>
              <a href={lienTelephone(v.telephone)} className="vt-bouton vt-bouton--contour">
                <Phone className="size-4" aria-hidden="true" /> {telephoneAffiche(v.telephone)}
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-[var(--fumee)] sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <LogoNox nom={v.nom} className="text-lg" />
          <p className="italic">L&apos;abus d&apos;alcool est dangereux pour la santé. À consommer avec modération.</p>
        </div>
        <Link href="/login" className="vt-nav-lien text-[0.8125rem]">
          Espace gérant
        </Link>
      </footer>
    </div>
  );
}
