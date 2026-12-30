import { createClient } from '@supabase/supabase-js';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;

let supabaseUrl: string | undefined;
if (rawSupabaseUrl && rawSupabaseUrl.startsWith('http')) {
  try {
    supabaseUrl = new URL(rawSupabaseUrl).origin;
  } catch {
    supabaseUrl = rawSupabaseUrl;
  }
}

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('SEU-PROJETO')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;
