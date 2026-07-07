const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://agmkrxxnprrevbekjemb.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFnbWtyeHhucHJyZXZiZWtqZW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MTIyMjMsImV4cCI6MjA5ODk4ODIyM30.ngitYCsyv9GBaa5lsejTMnFEQ8vaJZUiI8CixG9Og80'
);

async function testPublicView() {
  const targetMenuId = 'd20469e3-6ef8-4752-bb60-03bb88a70f15';
  const { data: categories, error } = await supabase
    .from("categories")
    .select(`*, items (*, item_variants (*))`)
    .eq("menu_id", targetMenuId)
    .order("sort_order", { ascending: true });

  console.log("Result:", JSON.stringify(categories, null, 2));
}

testPublicView();
