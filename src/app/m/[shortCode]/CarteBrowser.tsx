"use client";

import { useMemo, useRef, useState } from "react";
import {
  Beer,
  ChevronDown,
  Citrus,
  Coffee,
  CupSoda,
  Flame,
  GlassWater,
  Grape,
  Martini,
  Search,
  Sparkles,
  Wine,
  X,
} from "lucide-react";
import type { Article, Categorie, Restaurant, Variante } from "./types";

/* ------------------------------------------------------------------ */
/*  Utilitaires                                                        */
/* ------------------------------------------------------------------ */

/** Insensible à la casse ET aux accents : "biere" doit trouver "Bières". */
const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Un format sans nom réel : on affiche le prix seul, sans contenance. */
const formatMuet = (label: string) => label === "" || norm(label) === "standard";

const prixFr = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

/**
 * Certaines descriptions ne font que répéter la contenance ("33cl" pour un
 * format "33 cl"). On les masque : le filet de prix porte déjà l'information.
 */
const descriptionUtile = (item: Article) => {
  const d = item.description?.trim();
  if (!d) return null;
  const compact = norm(d).replace(/\s/g, "");
  const redondante = item.variants.some((v) => norm(v.label).replace(/\s/g, "") === compact);
  return redondante ? null : d;
};

const iconePour = (nom: string) => {
  const n = norm(nom);
  if (n.includes("pression") || n.includes("biere")) return Beer;
  if (n.includes("champagne") || n.includes("cremant") || n.includes("petillant")) return Sparkles;
  if (n.includes("vin") || n.includes("rouge") || n.includes("blanc") || n.includes("rose")) return Wine;
  if (n.includes("cocktail") || n.includes("mocktail")) return Martini;
  if (n.includes("soft") || n.includes("eau") || n.includes("soda")) return GlassWater;
  if (n.includes("cafe") || n.includes("the") || n.includes("chaud")) return Coffee;
  if (n.includes("aperitif") || n.includes("liqueur") || n.includes("digestif")) return Citrus;
  if (n.includes("whisky") || n.includes("rhum") || n.includes("vodka") || n.includes("tequila")) return Flame;
  if (n.includes("raisin") || n.includes("jus")) return Grape;
  return CupSoda;
};

/* ------------------------------------------------------------------ */
/*  Ligne de prix — l'élément signature                                */
/* ------------------------------------------------------------------ */

function LigneTarif({ variante, seule }: { variante: Variante; seule: boolean }) {
  const muet = formatMuet(variante.label);

  return (
    <div className="nox-tarif">
      {!muet && <span className="nox-mesure">{variante.label}</span>}
      {!(muet && seule) && <span className="nox-filet" aria-hidden="true" />}
      <span className="nox-prix">{prixFr(variante.price)}</span>
    </div>
  );
}

function LigneArticle({ item }: { item: Article }) {
  const description = descriptionUtile(item);
  // Un seul prix, sans format nommé : nom et prix tiennent sur la même ligne.
  const compacte = item.variants.length === 1 && formatMuet(item.variants[0].label);

  return (
    <li className={`nox-article${item.isAvailable ? "" : " nox-article--epuise"}`}>
      {compacte ? (
        <div className="nox-tarif">
          <span className="nox-nom">{item.name}</span>
          <span className="nox-filet" aria-hidden="true" />
          <span className="nox-prix">{prixFr(item.variants[0].price)}</span>
        </div>
      ) : (
        <>
          <div className="nox-nom">{item.name}</div>
          <div className="nox-formats">
            {item.variants.map((v) => (
              <LigneTarif key={v.id} variante={v} seule={item.variants.length === 1} />
            ))}
          </div>
        </>
      )}

      {description && <p className="nox-description">{description}</p>}
      {!item.isAvailable && <span className="nox-epuise">Épuisé</span>}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export function CarteBrowser({
  titreCarte,
  restaurant,
  categories,
}: {
  titreCarte: string;
  restaurant: Restaurant;
  categories: Categorie[];
}) {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const refsCategories = useRef<Record<string, HTMLDivElement | null>>({});

  const requete = norm(recherche);
  const enRecherche = requete.length > 0;

  const resultats = useMemo(() => {
    if (!enRecherche) return categories;
    return categories
      .map((cat) => {
        // Chercher le nom d'une catégorie renvoie toute la catégorie.
        if (norm(cat.name).includes(requete)) return cat;
        const items = cat.items.filter(
          (i) =>
            norm(i.name).includes(requete) ||
            norm(i.description ?? "").includes(requete) ||
            i.variants.some((v) => norm(v.label).includes(requete))
        );
        return { ...cat, items };
      })
      .filter((cat) => cat.items.length > 0);
  }, [categories, requete, enRecherche]);

  const nbResultats = resultats.reduce((total, c) => total + c.items.length, 0);
  const nbTotal = categories.reduce((total, c) => total + c.items.length, 0);

  const basculer = (id: string) => {
    const prochaine = ouverte === id ? null : id;
    setOuverte(prochaine);
    // Rouvrir plus bas dans la liste ne doit pas laisser l'en-tête hors écran.
    if (prochaine) {
      requestAnimationFrame(() => {
        refsCategories.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    }
  };

  return (
    <main className="nox-page">
      {/* ---------------------------- En-tête ---------------------------- */}
      <header className="nox-hero">
        {restaurant.address && <p className="nox-eyebrow">{restaurant.address}</p>}
        <h1 className="nox-enseigne">{restaurant.name ?? "Notre carte"}</h1>
        <p className="nox-baseline">Pub · Lounge · Bar</p>
        <div className="nox-titre-carte">
          <span className="nox-trait" aria-hidden="true" />
          <h2>{titreCarte}</h2>
          <span className="nox-trait" aria-hidden="true" />
        </div>
      </header>

      {/* --------------------------- Recherche --------------------------- */}
      <div className="nox-barre">
        <div className="nox-recherche">
          <Search className="nox-recherche__icone" aria-hidden="true" />
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={`Rechercher parmi ${nbTotal} boissons`}
            aria-label="Rechercher une boisson"
            className="nox-recherche__champ"
          />
          {enRecherche && (
            <button type="button" onClick={() => setRecherche("")} aria-label="Effacer la recherche">
              <X className="nox-recherche__icone" />
            </button>
          )}
        </div>
        {enRecherche && (
          <p className="nox-compteur" role="status">
            {nbResultats === 0
              ? "Aucun résultat"
              : `${nbResultats} boisson${nbResultats > 1 ? "s" : ""} dans ${resultats.length} catégorie${
                  resultats.length > 1 ? "s" : ""
                }`}
          </p>
        )}
      </div>

      {/* --------------------------- Catégories -------------------------- */}
      <div className="nox-liste">
        {resultats.length === 0 ? (
          <div className="nox-vide">
            <p>Aucune boisson ne correspond à «&nbsp;{recherche.trim()}&nbsp;».</p>
            <button type="button" onClick={() => setRecherche("")} className="nox-bouton-vide">
              Revoir toute la carte
            </button>
          </div>
        ) : (
          resultats.map((cat) => {
            // En recherche, tout est déplié : on montre ce qui a été trouvé.
            const estOuverte = enRecherche || ouverte === cat.id;
            const Icone = iconePour(cat.name);

            return (
              <div
                key={cat.id}
                ref={(el) => {
                  refsCategories.current[cat.id] = el;
                }}
                className="nox-categorie"
              >
                <h3>
                  <button
                    type="button"
                    onClick={() => basculer(cat.id)}
                    aria-expanded={estOuverte}
                    aria-controls={`panneau-${cat.id}`}
                    disabled={enRecherche}
                    className="nox-categorie__tete"
                  >
                    <Icone className="nox-categorie__icone" aria-hidden="true" />
                    <span className="nox-categorie__nom">{cat.name}</span>
                    <span className="nox-categorie__compte">{cat.items.length}</span>
                    {!enRecherche && (
                      <ChevronDown
                        className={`nox-categorie__chevron${estOuverte ? " est-ouverte" : ""}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </h3>

                <div id={`panneau-${cat.id}`} className="nox-panneau" data-ouvert={estOuverte}>
                  <div className="nox-panneau__masque">
                    <ul className="nox-articles">
                      {cat.items.map((item) => (
                        <LigneArticle key={item.id} item={item} />
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ---------------------------- Mentions --------------------------- */}
      <footer className="nox-pied">
        <p>Prix nets en euros, service compris.</p>
        <p className="nox-pied__loi">
          L&apos;abus d&apos;alcool est dangereux pour la santé. À consommer avec modération.
        </p>
        <p className="nox-pied__resto">
          {restaurant.name}
          {restaurant.address ? ` · ${restaurant.address}` : ""}
        </p>
      </footer>
    </main>
  );
}
