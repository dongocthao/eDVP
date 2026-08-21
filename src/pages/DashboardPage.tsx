import { useNavigate } from "react-router-dom";
import { LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";

/**
 * Dashboard (Screen 5) thuộc nhóm code song song khác — KHÔNG thuộc phạm vi
 * project này. Đây chỉ là điểm đến placeholder để luồng đăng nhập có nơi để
 * điều hướng tới và có thể test end-to-end; sẽ được thay bằng component thật
 * khi ghép code giữa 3 nhóm.
 */
export function DashboardPage() {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg-canvas p-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ocean-100 text-ocean-700">
        <LayoutDashboard className="h-6 w-6" />
      </div>
      <h1 className="text-2xl font-semibold text-text-main">Đăng nhập thành công</h1>
      <p className="max-w-md text-lg text-text-sub">
        Đây là placeholder cho Dashboard (Screen 5) — màn hình thật thuộc
        phạm vi của nhóm code khác, sẽ được ghép vào đây sau.
      </p>
      <Button variant="outline" onClick={handleSignOut}>
        Đăng xuất
      </Button>
    </div>
  );
}
