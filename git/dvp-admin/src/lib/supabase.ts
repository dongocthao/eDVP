import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.error(
    "[supabase] Thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY trong file .env — xem .env.example"
  );
}

// Client dùng anon key — CHỈ chạy các query đi qua RLS bình thường.
// Mọi thao tác cần quyền service_role (Supabase Auth Admin API: inviteUserByEmail,
// resetPasswordForEmail admin, updateUserById ban_duration...) PHẢI đi qua Edge
// Function riêng ở backend — KHÔNG BAO GIỜ được gọi trực tiếp từ client này.
// Xem TODO chi tiết trong src/hooks/useUsers.ts.
export const supabase = createClient<Database>(
  supabaseUrl ?? "",
  supabaseAnonKey ?? ""
);
