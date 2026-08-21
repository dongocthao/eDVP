import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { AppUserRow } from "@/types/database";

/** security.app_user active list — dùng cho select "Nhân viên khai thác" */
export function useActiveAppUsers() {
  return useQuery({
    queryKey: ["active-app-users"],
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("security")
        .from("app_user")
        .select("id, full_name, username, email, status")
        .eq("status", "active")
        .order("full_name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AppUserRow[];
    },
    staleTime: 5 * 60_000,
  });
}
