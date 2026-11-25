import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function isConfigured(url?: string, key?: string): boolean {
  return Boolean(
    url &&
      key &&
      url.startsWith("https://") &&
      !url.includes("your-project") &&
      !key.includes("your_supabase")
  );
}

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (!isConfigured(supabaseUrl, supabaseAnonKey)) {
    return null;
  }
  if (!browserClient) {
    browserClient = createClient(supabaseUrl!, supabaseAnonKey!);
  }
  return browserClient;
}

export function getSupabaseServerClient(): SupabaseClient | null {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseAnonKey;
  if (!isConfigured(supabaseUrl, serviceKey)) {
    return null;
  }
  return createClient(supabaseUrl!, serviceKey!, {
    auth: { persistSession: false },
  });
}

