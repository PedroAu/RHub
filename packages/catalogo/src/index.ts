// Catalog domain service layer
// Functions for Oferta, Entrega, Canal operations

import { createClient } from "@supabase/ssr";
import { Database } from "@rhub/shared";
import { cookies } from "next/headers";

export type Oferta = Database["public"]["Tables"]["oferta"]["Row"];
export type Entrega = Database["public"]["Tables"]["entrega"]["Row"];
export type Canal = Database["public"]["Tables"]["canal"]["Row"];

async function getSupabaseClient() {
  const cookieStore = await cookies();
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
      },
    }
  );
}

// Placeholder functions - implemented in Story 1.3+
export async function listarOfertas() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("oferta")
    .select("*")
    .eq("ativo", true);
  
  if (error) throw error;
  return data as Oferta[];
}

export async function listarEntregas() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.from("entrega").select("*");
  
  if (error) throw error;
  return data as Entrega[];
}

export async function buscarCronograma() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from("entrega")
    .select("*, oferta:oferta_id(*)")
    .not("data_inicio", "is", null);
  
  if (error) throw error;
  return data;
}
