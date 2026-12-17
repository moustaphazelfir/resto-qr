import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin, Phone, UserRound } from "lucide-react";
import { carteFontClasses } from "@/lib/carte-fonts";
import { chargerVitrine, decouperAdresse, lienItineraire, lienTelephone, telephoneAffiche } from "@/lib/vitrine";
import { REVEILLON, reveillonVisible } from "@/lib/evenement";
import { prixAffiche } from "@/lib/format";
import { AfficheReveillon } from "@/components/vitrine/AfficheReveillon";
import { DecompteCases } from "@/components/vitrine/Decompte";
import { LogoRond } from "@/components/vitrine/LogoRond";
import "./vitrine.css";

// Les informations viennent de l'admin : rafraîchies sans redéploiement.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const v = await chargerVitrine();
  const { ville } = decouperAdresse(v.adresse);
  return {
    title: `${v.nom} — ${v.signature}${ville ? ` à ${ville}` : ""}`,
    description: `${v.nom}, ${v.signature.toLowerCase()}. ${v.adresse}. Réservez vos soirées.`,
  };
}

export default async function Vitrine() {
  const v = await chargerVitrine();
  const { rue, ville, codeVille } = decouperAdresse(v.adresse);
  const avecReveillon = reveillonVisible();
  const { date } = REVEILLON;
  const ouverture = REVEILLON.programme[0].heure.split(/\s/)[0]; // « 20h00 »

  return (
    <div className={`vt ${carteFontClasses}`}>
      {/* =============================== HÉROS =============================== */}
      <header className="vt-heros vt-heros--brun">
        <nav className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8" aria-label="Navigation principale">
          <Link href="/" className="flex items-center gap-3" aria-label={`${v.nom}, accueil`}>
            <LogoRond taille={48} nom={v.nom} prioritaire />
          </Link>
          <div className="flex items-center gap-4 sm:gap-7">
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
            <p className="vt-traits vt-entree text-sm text-[var(--encre-2)]" style={{ "--i": 0 } as React.CSSProperties}>
              {ville}
            </p>
          )}
          <h1 className="vt-entree mt-8" style={{ "--i": 1 } as React.CSSProperties}>
            <span className="sr-only">
              {v.nom} — {v.signature}
            </span>
            {!avecReveillon && (
              <span className="vt-medaillon" aria-hidden="true">
                <LogoRond taille={280} nom={v.nom} prioritaire className="vt-medaillon__logo" />
              </span>
            )}
          </h1>
          {/* Pendant la période du Réveillon, l'affiche officielle remplace le médaillon. */}
          {avecReveillon && (
            <AfficheReveillon
              variante="face"
              sizes="(min-width: 640px) 26rem, 85vw"
              className="vt-entree mx-auto w-full max-w-[20rem] sm:max-w-[26rem]"
            />
          )}

          <nav className="mx-auto mt-14 max-w-xl text-left sm:mt-16" aria-label="Accès rapides">
            {avecReveillon && (
              <Link href={REVEILLON.lien} className="vt-ligne vt-entree" style={{ "--i": 3 } as React.CSSProperties}>
                <span className="vt-ligne__nom">
                  {REVEILLON.theme}
                  <span className="max-sm:hidden">, le {date.jour} {date.mois}</span>
                </span>
                <span className="vt-ligne__filet" aria-hidden="true" />
                <span className="vt-ligne__action">
                  Réserver <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </Link>
            )}
            <a
              href={lienItineraire(v.adresse)}
              target="_blank"
              rel="noopener noreferrer"
              className="vt-ligne vt-entree"
              style={{ "--i": 4 } as React.CSSProperties}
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
          <>
            {/* ---- Titre, compte à rebours (l'affiche est dans le bandeau d'accueil) ---- */}
            <section id="reveillon" aria-labelledby="titre-reveillon" className="vt-soiree">
              <div className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8 sm:py-24">
                <div>
                  <p className="text-[0.8125rem] font-medium uppercase tracking-[0.22em] text-[var(--or)]">
                    {v.nom} · {ville || "Mâcon"}
                  </p>
                  <h2 id="titre-reveillon" className="vt-display vt-or-vif vt-titre-evenement mt-5 font-semibold">
                    {REVEILLON.titre}
                  </h2>
                  <p className="vt-display mt-4 text-[1.375rem] uppercase tracking-[0.08em] text-[var(--or-clair)] sm:text-2xl">
                    {REVEILLON.theme} · {REVEILLON.dressCode}
                  </p>
                  <p className="mt-7 text-[1.0625rem] text-[var(--encre)]">
                    <strong className="font-semibold text-[var(--or-clair)]">
                      {date.jourSemaine} {date.jour} {date.mois} {date.annee}
                    </strong>
                    , dès {ouverture}
                  </p>
                  <p className="mx-auto mt-3 max-w-lg text-[1.0625rem] leading-relaxed text-[var(--encre-2)]">{REVEILLON.accroche}</p>

                  <p className="mt-10 text-[0.8125rem] font-medium uppercase tracking-[0.22em] text-[var(--or)]">Minuit dans</p>
                  <DecompteCases cible={REVEILLON.minuit} className="mx-auto mt-3 justify-center" />

                  <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
                    <Link href={REVEILLON.lien} className="vt-bouton vt-bouton--or">
                      Réserver mes places <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                    <a href="#tarifs" className="vt-bouton vt-bouton--contour">
                      Voir les tarifs
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* ---- Programme + billet (tarifs) ---- */}
            <section id="tarifs" aria-labelledby="titre-programme" className="bg-[var(--fond-2)]">
              <div className="mx-auto grid max-w-6xl gap-14 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-20">
                <div>
                  <h2 id="titre-programme" className="vt-display text-4xl font-semibold sm:text-5xl">
                    Le programme
                  </h2>
                  <p className="mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-[var(--encre-2)]">
                    {REVEILLON.theme}, en {REVEILLON.dressCode.toLowerCase()} : venez masqués, le NOX s&apos;occupe du reste.
                  </p>
                  <ol className="vt-programme mt-12" aria-label="Programme de la soirée">
                    {REVEILLON.programme.map((etape) => (
                      <li key={etape.heure} data-temps-fort={etape.heure === "Minuit"}>
                        <p className="vt-display text-lg text-[var(--or)]">{etape.heure}</p>
                        <p className="mt-0.5 text-[0.9375rem] text-[var(--encre)]">{etape.titre}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="vt-billet self-start">
                  <div className="vt-billet__talon px-7 pb-6 pt-7">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="vt-display text-xl font-semibold">Tarifs & réservation</p>
                      <p className="text-sm text-[var(--taupe)]">
                        {date.jour} {date.mois}
                      </p>
                    </div>
                    <p className="mt-1 text-sm text-[var(--taupe)]">{REVEILLON.inclus}.</p>
                  </div>

                  <div className="px-7 pb-7 pt-8">
                    <ul className="space-y-5">
                      {REVEILLON.tarifs.map((t) => (
                        <li key={t.nom} className={t.code ? "" : "opacity-60"}>
                          <div className="vt-tarif">
                            <span className="vt-tarif__nom">{t.nom}</span>
                            <span className="vt-tarif__filet" aria-hidden="true" />
                            <span className="vt-tarif__prix">{prixAffiche(t.prix)}</span>
                          </div>
                          {(t.detail || !t.code) && <p className="vt-tarif__detail">{t.detail ?? "Le soir même, à l'entrée."}</p>}
                        </li>
                      ))}
                    </ul>

                    <Link href={REVEILLON.lien} className="vt-bouton vt-bouton--noir mt-8 w-full">
                      Réserver mes places <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                    <p className="mt-4 text-center text-[0.8125rem] leading-relaxed text-[var(--taupe)]">
                      Paiement par carte en ligne, ou règlement sur place le soir même.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </>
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

      <footer className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-[var(--encre-2)] sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <LogoRond taille={44} nom={v.nom} />
          <p className="italic">L&apos;abus d&apos;alcool est dangereux pour la santé. À consommer avec modération.</p>
        </div>
        <Link href="/login" className="vt-nav-lien text-[0.8125rem]">
          Espace gérant
        </Link>
      </footer>
    </div>
  );
}
