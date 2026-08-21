import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  // Không throw cứng để app vẫn build/preview được khi chưa cấu hình .env,
  // nhưng cảnh báo rõ ràng ra console cho dev biết.
  // eslint-disable-next-line no-console
  console.warn(
    "[supabase] Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY — xem file .env.example"
  );
}

export const supabase = createClient<Database>(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-anon-key"
);
