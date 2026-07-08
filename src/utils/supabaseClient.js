import { createClient } from '@supabase/supabase-js';

// Cloud sync is optional: without env vars the app runs in local-only mode
// (localStorage), exactly like before. Set VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY in .env (local) and in Vercel (production).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export const isCloudEnabled = () => supabase !== null;
