import { useNavigate } from "react-router-dom";
import { Construction } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface PlaceholderScreenProps {
  title: string;
  note?: string;
}

/**
 * Dùng cho các route được điều hướng tới từ Screen 1 nhưng chưa thuộc phạm vi
 * code ở tin nhắn này (Document Detail, Xem & In, Dashboard...) — sẽ được ghép
 * sau khi các màn hình đó được code riêng (đúng theo hướng dẫn "khai báo route
 * bình thường kể cả khi component đích chưa tồn tại").
 */
export function PlaceholderScreen({ title, note }: PlaceholderScreenProps) {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-bg-canvas text-center">
      <Construction className="h-8 w-8 text-text-sub" />
      <h1 className="text-xl font-semibold text-text-main">{title}</h1>
      <p className="max-w-md text-md text-text-sub">
        {note ?? "Màn hình này sẽ được code ở tin nhắn tiếp theo và ghép vào project sau."}
      </p>
      <Button variant="secondary" onClick={() => navigate(-1)}>
        Quay lại
      </Button>
    </div>
  );
}
