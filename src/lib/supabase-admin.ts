import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase « service_role » — SERVEUR UNIQUEMENT (routes /api).
 *
 * Il contourne la RLS : il ne sert qu'à enregistrer un paiement Stripe déjà
 * vérifié (signature du webhook ou session lue chez Stripe) et à relire la
 * réservation correspondante. Ne jamais l'importer dans un composant client :
 * la clé SUPABASE_SERVICE_ROLE_KEY n'a pas le préfixe NEXT_PUBLIC_ et resterait
 * de toute façon vide dans le navigateur.
 */
let client: SupabaseClient | null | undefined;

export function supabaseAdmin(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && cle ? createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}
