import { Badge } from "@/components/ui/badge";
import type { UserGroupRow } from "@/types/database";

interface UserGroupChipsProps {
  groups: Pick<UserGroupRow, "id" | "code" | "name">[];
}

// [ĐÃ CHỐT — Spec_06 mục 2.1 & C6.2] User có thể thuộc nhiều nhóm (N-N) — hiện
// TẤT CẢ nhóm dạng nhiều chip nhỏ liền nhau, không giới hạn 1 nhóm "chính".
export function UserGroupChips({ groups }: UserGroupChipsProps) {
  if (groups.length === 0) {
    return <span className="text-sm text-text-sub">Chưa gán nhóm</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {groups.map((g) => (
        <Badge key={g.id} variant="outline" className="font-normal">
          {g.name}
        </Badge>
      ))}
    </div>
  );
}
