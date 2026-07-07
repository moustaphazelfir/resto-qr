export const mockMenuData = {
  restaurant: {
    name: "LE NOX",
    description: "Pub · Lounge · Bar",
    theme: {
      primaryColor: "#1062FE",
    }
  },
  categories: [
    {
      id: "bieres-pression",
      name: "Bières Pression",
      items: [
        { id: "blonde", name: "Blonde", variants: [{ label: "25 cl", price: 3.5 }, { label: "50 cl", price: 6.0 }] },
        { id: "blanche", name: "Blanche", variants: [{ label: "25 cl", price: 4.0 }, { label: "50 cl", price: 7.5 }] },
        { id: "ipa", name: "IPA", variants: [{ label: "25 cl", price: 4.5 }, { label: "50 cl", price: 8.0 }] }
      ]
    },
    {
      id: "bieres-bouteilles",
      name: "Bières Bouteilles",
      items: [
        { id: "guinness", name: "Guinness", description: "33cl", variants: [{ label: "33 cl", price: 8.0 }, { label: "65 cl", price: 12.0 }] },
        { id: "paix-dieu", name: "Paix Dieu", description: "33cl", variants: [{ label: "Standard", price: 6.5 }] },
        { id: "chouffe", name: "Chouffe", description: "33cl", variants: [{ label: "Standard", price: 6.5 }] },
        { id: "desperados", name: "Desperados", description: "33cl", variants: [{ label: "Standard", price: 5.5 }] }
      ]
    },
    {
      id: "cocktails",
      name: "Cocktails Signature Nox",
      items: [
        { id: "mojito", name: "Mojito", description: "Rhum blanc, citron vert, menthe, sucre, eau gazeuse", variants: [{ label: "Standard", price: 9.0 }] },
        { id: "pina", name: "Piña Colada", description: "Rhum blanc, jus d'ananas, lait de coco", variants: [{ label: "Standard", price: 9.0 }] },
        { id: "spritz", name: "Spritz", description: "Prosecco, Aperol, eau gazeuse", variants: [{ label: "Standard", price: 9.0 }] },
        { id: "sangria", name: "Sangria Pichet", description: "Vin rouge, fruits, épices · 1,5 L", variants: [{ label: "Pichet", price: 28.0 }] }
      ]
    }
  ]
};
