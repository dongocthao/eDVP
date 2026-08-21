import { cn } from "@/lib/utils";

interface PasswordStrengthMeterProps {
  password: string;
}

function computeScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
}

const LEVELS = [
  { max: 1, label: "Rất yếu", color: "bg-danger" },
  { max: 2, label: "Yếu", color: "bg-danger" },
  { max: 3, label: "Trung bình", color: "bg-warning" },
  { max: 4, label: "Khá mạnh", color: "bg-ocean-600" },
  { max: 5, label: "Mạnh", color: "bg-success" },
];

/** `pwd-strength` — hiển thị độ mạnh mật khẩu theo thời gian thực (Spec_07 mục 6). */
export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null;
  const score = computeScore(password);
  const level = LEVELS.find((l) => score <= l.max) ?? LEVELS[LEVELS.length - 1];

  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        {LEVELS.map((_, idx) => (
          <div
            key={idx}
            className={cn(
              "h-1.5 flex-1 rounded-full bg-border-base",
              idx < score && level.color
            )}
          />
        ))}
      </div>
      <p className="text-sm text-text-sub">Độ mạnh: {level.label}</p>
    </div>
  );
}
