const { createClient } = require('@supabase/supabase-js');

/**
 * Remplit la base avec la carte des boissons du NOX.
 *
 * ⚠️  DESTRUCTIF : supprime TOUTES les cartes de l'établissement avant de les
 * recréer. Les QR codes existants (déjà imprimés !) seront supprimés eux aussi.
 *
 * Usage (PowerShell) :
 *   $env:SEED_EMAIL="..."; $env:SEED_PASSWORD="..."; node --env-file=.env.local scripts/seed-nox-menu.js --i-understand-this-deletes-everything
 *
 * Les identifiants ne doivent JAMAIS être écrits dans ce fichier.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.SEED_EMAIL;
const password = process.env.SEED_PASSWORD;

if (!url || !anonKey || !email || !password) {
  console.error("Variables manquantes : NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SEED_EMAIL, SEED_PASSWORD");
  process.exit(1);
}
if (!process.argv.includes("--i-understand-this-deletes-everything")) {
  console.error("Refusé : ce script supprime toutes les cartes et QR codes. Relancez avec --i-understand-this-deletes-everything");
  process.exit(1);
}

const supabase = createClient(url, anonKey);

async function run() {
  console.log("Connexion au compte...");
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({ email, password });

  if (authErr) {
    console.error("Erreur auth:", authErr.message);
    return;
  }
  const user = authData.user;
  console.log("Connecté en tant que:", user.email);

  // 1. Récupérer le restaurant
  const { data: restos } = await supabase.from('restaurants').select('id').limit(1);
  if (!restos || restos.length === 0) {
    console.error("Aucun restaurant trouvé.");
    return;
  }
  const restoId = restos[0].id;
  console.log("ID Restaurant:", restoId);

  // 2. Nettoyer les anciennes données (Menus, Categories, Items, QR codes)
  console.log("Nettoyage des anciennes données...");
  await supabase.from('menus').delete().eq('restaurant_id', restoId);

  // 3. Créer le nouveau menu "Carte des Boissons"
  console.log("Création de la carte 'Carte des Boissons'...");
  const { data: menu, error: menuErr } = await supabase
    .from('menus')
    .insert([{ restaurant_id: restoId, title: 'Carte des Boissons', status: 'published' }])
    .select()
    .single();

  if (menuErr || !menu) {
    console.error("Erreur création menu:", menuErr);
    return;
  }
  const menuId = menu.id;
  console.log("Carte des Boissons créée avec succès (ID:", menuId, ")");

  // 4. Définir les données à insérer
  const data = [
    {
      category: "Bières Pression",
      items: [
        { name: "Blonde", variants: [{ label: "25 cl", price: 3.5 }, { label: "50 cl", price: 6.0 }] },
        { name: "Blanche", variants: [{ label: "25 cl", price: 4.0 }, { label: "50 cl", price: 7.5 }] },
        { name: "IPA", variants: [{ label: "25 cl", price: 4.5 }, { label: "50 cl", price: 8.0 }] }
      ]
    },
    {
      category: "Bières Bouteilles",
      items: [
        { name: "Guinness", description: "33cl", variants: [{ label: "33 cl", price: 8.0 }, { label: "65 cl", price: 12.0 }] },
        { name: "Paix Dieu", description: "33cl", variants: [{ label: "33 cl", price: 6.5 }] },
        { name: "Chouffe", description: "33cl", variants: [{ label: "33 cl", price: 6.5 }] },
        { name: "Rodenbach Fruitage", description: "33cl", variants: [{ label: "33 cl", price: 6.0 }] },
        { name: "Desperados", description: "33cl", variants: [{ label: "33 cl", price: 5.5 }] },
        { name: "Desperados Sans Alcool", description: "33cl", variants: [{ label: "33 cl", price: 5.0 }] }
      ]
    },
    {
      category: "Softs & Eaux",
      items: [
        { name: "Cristaline — Eau Plate", description: "33cl", variants: [{ label: "33 cl", price: 2.0 }] },
        { name: "Perrier — Eau Gazeuse", description: "33cl", variants: [{ label: "33 cl", price: 3.0 }] },
        { name: "San Pellegrino", description: "1L", variants: [{ label: "1 L", price: 6.0 }] },
        { name: "Sirop à l'Eau", variants: [{ label: "Standard", price: 3.0 }] },
        { name: "Limonade", description: "25cl", variants: [{ label: "25 cl", price: 3.5 }] },
        { name: "Jus Granini", description: "25cl · tomate, ananas, abricot, orange, fraise, mangue", variants: [{ label: "25 cl", price: 4.0 }] },
        { name: "Orangina", variants: [{ label: "Standard", price: 4.0 }] },
        { name: "Schweppes", description: "Agrumes ou Tonic", variants: [{ label: "Standard", price: 4.0 }] },
        { name: "Oasis Tropical", variants: [{ label: "Standard", price: 4.0 }] },
        { name: "Ginger Beer", description: "33cl", variants: [{ label: "33 cl", price: 4.0 }] },
        { name: "Gingembre", description: "33cl", variants: [{ label: "33 cl", price: 4.0 }] },
        { name: "Bissap", description: "33cl", variants: [{ label: "33 cl", price: 4.0 }] },
        { name: "Coca-Cola / Sans Sucre", variants: [{ label: "Standard", price: 4.0 }] }
      ]
    },
    {
      category: "Mocktails — Sans Alcool",
      items: [
        { name: "Virgin Mojito", description: "Sirop de rhum, citron vert, eau gazeuse, sucre à la menthe", variants: [{ label: "Standard", price: 7.0 }] },
        { name: "Piña Colada Virgin", description: "Jus d'ananas, lait de coco", variants: [{ label: "Standard", price: 7.0 }] }
      ]
    },
    {
      category: "Cocktails Signature Nox",
      items: [
        { name: "Mojito", description: "Rhum blanc, citron vert, menthe, sucre, eau gazeuse", variants: [{ label: "Standard", price: 9.0 }] },
        { name: "Piña Colada", description: "Rhum blanc, jus d'ananas, lait de coco", variants: [{ label: "Standard", price: 9.0 }] },
        { name: "Poma", description: "Tequila, jus pamplemousse, jus citron vert, sirop de carme, poivre", variants: [{ label: "Standard", price: 9.0 }] },
        { name: "Cosmo", description: "Vodka, triple sec, jus de cranberry, citron vert", variants: [{ label: "Standard", price: 9.0 }] },
        { name: "Spritz", description: "Prosecco, Aperol, eau gazeuse", variants: [{ label: "Standard", price: 9.0 }] },
        { name: "Sangria Pichet", description: "Vin rouge, fruits, épices · 1,5 L", variants: [{ label: "Standard", price: 28.0 }] }
      ]
    },
    {
      category: "Champagnes",
      items: [
        { name: "Chassenay D'arce", description: "Cuvée Première Brut", variants: [{ label: "75 cl", price: 60.0 }] },
        { name: "Paul Romain", description: "Champagne Brut", variants: [{ label: "75 cl", price: 70.0 }, { label: "12 cl flûte", price: 7.0 }] },
        { name: "Moët & Chandon Impérial", description: "Champagne Brut", variants: [{ label: "75 cl", price: 100.0 }, { label: "12 cl flûte", price: 10.0 }] },
        { name: "Veuve Clicquot", description: "Champagne Brut · Grande Maison", variants: [{ label: "75 cl", price: 130.0 }] },
        { name: "Ruinart Brut", description: "Maison Ruinart · Reims", variants: [{ label: "75 cl", price: 130.0 }] },
        { name: "Ruinart Blanc de Blancs", description: "100% Chardonnay · M.Ruinart", variants: [{ label: "75 cl", price: 150.0 }] }
      ]
    },
    {
      category: "Crémant & Rosé Pétillant",
      items: [
        { name: "Crémant de Bourgogne Rosé", description: "Cave d'Azé - Saône-et-Loire · AOC Crémant de Bourgogne", variants: [{ label: "75 cl", price: 30.0 }] },
        { name: "Prosecco Rosé Brut", description: "ExtraDry · Italie", variants: [{ label: "75 cl", price: 29.0 }] },
        { name: "EXTATIC", variants: [{ label: "75 cl", price: 29.0 }] },
        { name: "ICE FLOW", variants: [{ label: "75 cl", price: 35.0 }] }
      ]
    },
    {
      category: "Vins Rosés",
      items: [
        { name: "Costières de Nîmes", description: "Rosé · 75cl · AOC Costières de Nîmes", variants: [{ label: "75 cl", price: 22.0 }, { label: "12 cl verre", price: 6.0 }] },
        { name: "SAN Pieru", description: "Rosé de Corse · 75 cl · IGP Île de Beauté", variants: [{ label: "75 cl", price: 30.0 }, { label: "12 cl verre", price: 7.0 }] },
        { name: "Munity", description: "Rosé · 75cl · AOP Coteaux d'Aix-en-Provence", variants: [{ label: "75 cl", price: 35.0 }] }
      ]
    },
    {
      category: "Vins Blancs",
      items: [
        { name: "Mâcon IGP Vieilles Vignes", description: "Chardonnay · 75cl · 2024 · IGP Mâconnais · Saône-et-Loire", variants: [{ label: "75 cl", price: 22.0 }, { label: "12 cl verre", price: 5.5 }] },
        { name: "Saint-Véran", description: "Chardonnay · 75cl · 2024 · AOC Saint-Véran · Mâconnais", variants: [{ label: "75 cl", price: 28.0 }, { label: "12 cl verre", price: 7.0 }] }
      ]
    },
    {
      category: "Vins Rouges",
      items: [
        { name: "Chiroubles", description: "Gamay · Cru Beaujolais · fruité & élégant · AOC Chiroubles", variants: [{ label: "75 cl", price: 22.0 }, { label: "12 cl verre", price: 5.5 }] },
        { name: "Morgon", description: "Gamay · Cru Beaujolais · structuré & charnu · AOC Morgon", variants: [{ label: "75 cl", price: 25.0 }, { label: "12 cl verre", price: 6.0 }] },
        { name: "Moulin-à-Vent", description: "Gamay · Cru Beaujolais · le plus prestigieux · AOC Moulin-à-Vent", variants: [{ label: "75 cl", price: 28.0 }, { label: "12 cl verre", price: 7.0 }] }
      ]
    },
    {
      category: "Apéritifs",
      items: [
        { name: "Pastis", variants: [{ label: "2 cl", price: 3.0 }] },
        { name: "Hendrick's", description: "Écosse", variants: [{ label: "4 cl", price: 9.0 }] },
        { name: "Porto Sanderman", description: "Rouge ou Blanc", variants: [{ label: "2 cl", price: 3.0 }] },
        { name: "Kir Fruits", description: "14 cl", variants: [{ label: "14 cl", price: 4.0 }] },
        { name: "Kir Royal", description: "Champagne · 14cl", variants: [{ label: "14 cl", price: 8.0 }] }
      ]
    },
    {
      category: "Vodka",
      items: [
        { name: "Poliakov", description: "100 cl", variants: [{ label: "Bouteille", price: 90.0 }] },
        { name: "Belvédère", description: "100 cl", variants: [{ label: "Bouteille", price: 120.0 }] }
      ]
    },
    {
      category: "Liqueurs & Digestifs",
      items: [
        { name: "Chartreuse", description: "46,8° — Jacoulot", variants: [{ label: "4 cl", price: 7.0 }] },
        { name: "Liqueur Menthe Poivrée", description: "27° — by Jacoulot", variants: [{ label: "4 cl", price: 7.0 }] },
        { name: "Cointreau", variants: [{ label: "4 cl", price: 6.0 }] },
        { name: "Baileys", variants: [{ label: "4 cl", price: 7.0 }] },
        { name: "Martini", description: "6cl", variants: [{ label: "6 cl", price: 4.0 }] },
        { name: "Crème de Cassis", variants: [{ label: "4 cl", price: 5.0 }] },
        { name: "Lemon by Jacoulot", variants: [{ label: "4 cl", price: 6.0 }] }
      ]
    },
    {
      category: "Rhum",
      items: [
        { name: "Captain Morgan", variants: [{ label: "Bouteille 70 cl", price: 70.0 }, { label: "4 cl verre", price: 7.0 }] },
        { name: "Don Papa Baroko", variants: [{ label: "Bouteille 70 cl", price: 100.0 }, { label: "4 cl verre", price: 9.0 }] },
        { name: "Havana Club", variants: [{ label: "Bouteille 70 cl", price: 70.0 }, { label: "4 cl verre", price: 7.0 }] },
        { name: "Saint James", variants: [{ label: "Bouteille 70 cl", price: 70.0 }, { label: "4 cl verre", price: 7.0 }] }
      ]
    },
    {
      category: "Whisky",
      items: [
        { name: "Japanese Blend", description: "Blended Whisky", variants: [{ label: "Bouteille", price: 120.0 }, { label: "4 cl verre", price: 12.0 }] },
        { name: "Jameson", description: "Irish Whiskey", variants: [{ label: "Bouteille", price: 70.0 }, { label: "4 cl verre", price: 9.0 }] },
        { name: "Clan Campbell", description: "Blended Scotch", variants: [{ label: "Bouteille", price: 70.0 }, { label: "4 cl verre", price: 7.0 }] },
        { name: "Jack Daniel's Honey", description: "Tennessee Honey", variants: [{ label: "Bouteille", price: 80.0 }] },
        { name: "Jack Daniel's", description: "Tennessee", variants: [{ label: "Bouteille", price: 100.0 }] },
        { name: "Chivas Regal 12 ans", description: "Blended Scotch", variants: [{ label: "Bouteille", price: 120.0 }] },
        { name: "Chivas Regal 18 ans", description: "Blended Scotch", variants: [{ label: "Bouteille", price: 140.0 }] },
        { name: "J&B", variants: [{ label: "Bouteille", price: 70.0 }] }
      ]
    },
    {
      category: "Tequila",
      items: [
        { name: "Sélection disponible", description: "Nous consulter au bar", variants: [{ label: "Standard", price: 0.0 }] }
      ]
    }
  ];

  // 5. Boucler et insérer les catégories, articles et variantes
  console.log("Insertion des catégories, articles et variantes...");
  for (let cIdx = 0; cIdx < data.length; cIdx++) {
    const cData = data[cIdx];
    
    // Insérer la catégorie
    const { data: cat, error: catErr } = await supabase
      .from('categories')
      .insert([{ menu_id: menuId, name: cData.category, sort_order: cIdx }])
      .select()
      .single();

    if (catErr || !cat) {
      console.error(`Erreur création catégorie ${cData.category}:`, catErr);
      continue;
    }

    for (let iIdx = 0; iIdx < cData.items.length; iIdx++) {
      const iData = cData.items[iIdx];

      // Insérer l'article
      const { data: item, error: itemErr } = await supabase
        .from('items')
        .insert([{ category_id: cat.id, name: iData.name, description: iData.description || null, sort_order: iIdx }])
        .select()
        .single();

      if (itemErr || !item) {
        console.error(`Erreur création item ${iData.name}:`, itemErr);
        continue;
      }

      // Insérer les variantes de prix
      const variants = iData.variants.map((v, vIdx) => ({
        item_id: item.id,
        label: v.label,
        price: v.price,
        sort_order: vIdx
      }));

      const { error: varErr } = await supabase.from('item_variants').insert(variants);
      if (varErr) {
        console.error(`Erreur création variantes pour ${iData.name}:`, varErr);
      }
    }
  }

  // 6. Créer un QR Code lié à cette carte automatiquement
  console.log("Génération du QR Code de la table 1...");
  // Générer un code court unique de 6 caractères
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let shortCode = '';
  for (let i = 0; i < 6; i++) {
    shortCode += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const { data: qrCode, error: qrErr } = await supabase
    .from('qr_codes')
    .insert([{
      restaurant_id: restoId,
      menu_id: menuId,
      label: 'TABLE 1',
      short_code: shortCode,
      active: true
    }])
    .select()
    .single();

  if (qrErr) {
    console.error("Erreur création QR code:", qrErr);
  } else {
    console.log(`QR Code créé avec succès ! Code court : ${shortCode}`);
    console.log(`URL de consultation : /m/${shortCode}`);
  }
  
  console.log("=== TOUT A ÉTÉ CRÉÉ AVEC SUCCÈS ! ===");
}

run();
