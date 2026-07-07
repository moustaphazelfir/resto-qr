const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://agmkrxxnprrevbekjemb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFnbWtyeHhucHJyZXZiZWtqZW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTIyMjMsImV4cCI6MjA5ODk4ODIyM30.ngitYCsyv9GBaa5lsejTMnFEQ8vaJZUiI8CixG9Og80'
);

async function wipeData() {
  console.log("Connexion au compte...");
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: 'moustaphagbetnkom@gmail.com',
    password: '691232402aA' // Utilisé précédemment par l'agent
  });

  if (authErr) {
    console.error("Erreur de connexion:", authErr.message);
    return;
  }
  
  console.log("Connecté avec succès. Suppression de toutes les cartes...");
  
  // Supprimer toutes les cartes (menus) appartenant à ce restaurant
  // Le ON DELETE CASCADE de la base de données se chargera de supprimer les catégories, items, et QR codes
  
  // 1. Récupérer l'ID du restaurant
  const { data: restos } = await supabase.from('restaurants').select('id').limit(1);
  if (!restos || restos.length === 0) {
    console.log("Aucun restaurant trouvé.");
    return;
  }
  
  const restoId = restos[0].id;
  
  // 2. Supprimer les menus
  const { data: deleted, error: delErr } = await supabase
    .from('menus')
    .delete()
    .eq('restaurant_id', restoId);
    
  if (delErr) {
    console.error("Erreur lors de la suppression:", delErr);
  } else {
    console.log("Suppression terminée avec succès !");
  }
}

wipeData();
