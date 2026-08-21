import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface OtpInputProps {
  length?: number;
  onComplete: (code: string) => void;
  disabled?: boolean;
  error?: boolean;
  /** Tăng giá trị này để buộc component xoá trắng lại (vd sau khi verify sai). */
  resetKey?: number;
}

/**
 * 6 ô nhập OTP/TOTP — auto-focus ô kế tiếp khi nhập, hỗ trợ dán (paste) cả
 * chuỗi, Backspace lùi về ô trước. Tự động gọi onComplete khi đủ `length` số,
 * KHÔNG cần nút "Xác nhận" riêng — đúng hành vi chuẩn OTP input trong Spec_07.
 */
export function OtpInput({
  length = 6,
  onComplete,
  disabled = false,
  error = false,
  resetKey = 0,
}: OtpInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(""));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasFiredRef = useRef(false);

  useEffect(() => {
    setValues(Array(length).fill(""));
    hasFiredRef.current = false;
    inputRefs.current[0]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, length]);

  const triggerIfComplete = (next: string[]) => {
    const code = next.join("");
    if (code.length === length && !next.includes("") && !hasFiredRef.current) {
      hasFiredRef.current = true;
      onComplete(code);
    }
  };

  const handleChange = (idx: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = [...values];
    next[idx] = digit;
    setValues(next);
    if (digit && idx < length - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
    triggerIfComplete(next);
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !values[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(length).fill("");
    pasted.split("").forEach((d, i) => (next[i] = d));
    setValues(next);
    const focusIdx = Math.min(pasted.length, length - 1);
    inputRefs.current[focusIdx]?.focus();
    triggerIfComplete(next);
  };

  return (
    <div className="flex justify-center gap-2.5">
      {values.map((v, idx) => (
        <input
          key={idx}
          ref={(el) => (inputRefs.current[idx] = el)}
          value={v}
          disabled={disabled}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          inputMode="numeric"
          maxLength={1}
          className={cn(
            "h-12 w-10 rounded-md border text-center text-2xl font-semibold text-text-main focus:outline-none focus:ring-2 focus:ring-ocean-600 disabled:opacity-50",
            error ? "border-danger bg-danger-bg" : "border-border-base bg-bg-panel"
          )}
        />
      ))}
    </div>
  );
}
