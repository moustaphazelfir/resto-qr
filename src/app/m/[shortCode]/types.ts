export type Variante = {
  id: string;
  /** Contenance ou format : "25 cl", "Bouteille"… Vide si l'article a un prix unique. */
  label: string;
  price: number;
};

export type Article = {
  id: string;
  name: string;
  description: string | null;
  isAvailable: boolean;
  variants: Variante[];
};

export type Categorie = {
  id: string;
  name: string;
  items: Article[];
};

export type Restaurant = {
  name: string | null;
  address: string | null;
  phone: string | null;
  /** Signature affichée sous l'enseigne (ex. « Bar lounge · Tapas · Brunch »). */
  tagline?: string | null;
};
