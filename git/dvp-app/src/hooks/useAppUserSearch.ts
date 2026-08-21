import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { AppUserRow } from "@/types/database";

/** Tìm user theo tên/username/email — dùng cho modal "Chia sẻ" (Spec_02 mục 5 hàng #19) */
export function useAppUserSearch(query: string) {
  return useQuery({
    queryKey: ["app-user-search", query],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("security")
        .from("app_user")
        .select("id, full_name, username, email, status")
        .eq("status", "active")
        .or(`full_name.ilike.%${query}%,username.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(20);
      if (error) throw error;
      return (data ?? []) as AppUserRow[];
    },
    enabled: query.trim().length >= 2,
  });
}
