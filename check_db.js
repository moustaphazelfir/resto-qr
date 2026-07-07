const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://agmkrxxnprrevbekjemb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFnbWtyeHhucHJyZXZiZWtqZW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTIyMjMsImV4cCI6MjA5ODk4ODIyM30.ngitYCsyv9GBaa5lsejTMnFEQ8vaJZUiI8CixG9Og80'
);

async function checkDb() {
  console.log("Checking DB state...");
  // Login as user to test RLS
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: 'moustaphagbetnkom@gmail.com',
    password: '691232402aA'
  });
  if (authErr) {
    console.error("Auth error:", authErr.message);
    return;
  }
  const user = authData.user;
  console.log("Logged in as:", user.email, user.id);

  const { data: profiles, error: pErr } = await supabase.from('profiles').select('*').eq('user_id', user.id);
  console.log("Profiles:", profiles, pErr);

  const { data: restos, error: rErr } = await supabase.from('restaurants').select('*');
  console.log("Restaurants visible:", restos, rErr);
  
  const { data: menus, error: mErr } = await supabase.from('menus').select('*');
  console.log("Menus visible:", menus, mErr);
}

checkDb();
