import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { AppUserRow } from "@/types/database";

/** User đang đăng nhập (security.app_user) — dùng để set updated_by, uploaded_by, người gửi nhắc/chia sẻ */
export function useCurrentUser() {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: async () => {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      if (authErr) throw authErr;
      const uid = authData.user?.id;
      if (!uid) return null;

      const { data, error } = await supabase
        .schema("security")
        .from("app_user")
        .select("id, full_name, username, email, status")
        .eq("id", uid)
        .single();
      if (error) throw error;
      return data as AppUserRow;
    },
    staleTime: 5 * 60_000,
  });
}
