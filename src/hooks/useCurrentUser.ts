import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { AppUserRow } from '@/types/database';

/** Lấy id user hiện tại (security.app_user.id = auth.users.id) qua supabase.auth. */
export function useCurrentUserId() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.user?.id ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { userId, loading };
}

/** User đang đăng nhập (security.app_user), dùng bởi module Documents. */
export function useCurrentUser() {
  return useQuery({
    queryKey: ['current-user'],
    queryFn: async () => {
      const { data: authData, error: authErr } = await supabase.auth.getUser();
      if (authErr) throw authErr;
      const uid = authData.user?.id;
      if (!uid) return null;

      const { data, error } = await supabase
        .schema('security')
        .from('app_user')
        .select('id, full_name, username, email, status')
        .eq('id', uid)
        .single();
      if (error) throw error;
      return data as AppUserRow;
    },
    staleTime: 5 * 60_000,
  });
}
