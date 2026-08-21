import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { OtpInput } from "@/components/auth/OtpInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getTotpFactorId,
  useMfaChallengeMutation,
  useMfaVerifyMutation,
  verifyBackupCode,
} from "@/hooks/useAuthFlows";

interface LoginMfaViewProps {
  userId: string;
  onSuccess: () => void;
}

export function LoginMfaView({ userId, onSuccess }: LoginMfaViewProps) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [backupCode, setBackupCode] = useState("");
  const [backupSubmitting, setBackupSubmitting] = useState(false);

  const challengeMutation = useMfaChallengeMutation();
  const verifyMutation = useMfaVerifyMutation();

  // Lấy factor TOTP đã verify của user + xin sẵn 1 challenge khi vào màn này.
  useEffect(() => {
    (async () => {
      try {
        const id = await getTotpFactorId();
        setFactorId(id);
        if (id) {
          const challenge = await challengeMutation.mutateAsync(id);
          setChallengeId(challenge.id);
        } else {
          setError("Tài khoản yêu cầu MFA nhưng chưa thiết lập TOTP — liên hệ Quản trị hệ thống.");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Không thể khởi tạo xác thực MFA.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleComplete = async (code: string) => {
    if (!factorId || !challengeId) return;
    setError(null);
    try {
      await verifyMutation.mutateAsync({ factorId, challengeId, code });
      onSuccess();
    } catch {
      setError("Mã không đúng.");
      setResetKey((k) => k + 1);
      // Challenge cũ coi như đã dùng/hỏng sau lần verify sai — xin challenge
      // mới ngay để lần nhập tiếp theo hoạt động được.
      try {
        const challenge = await challengeMutation.mutateAsync(factorId);
        setChallengeId(challenge.id);
      } catch {
        // bỏ qua — sẽ báo lỗi ở lần verify kế tiếp nếu vẫn không xin được challenge
      }
    }
  };

  const handleBackupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBackupSubmitting(true);
    const result = await verifyBackupCode(userId, backupCode);
    setBackupSubmitting(false);
    if (result.success) {
      onSuccess();
    } else {
      setError(result.message ?? "Mã không đúng hoặc đã dùng.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h1 className="text-xl font-semibold text-text-main">Xác thực 2 lớp</h1>
        <p className="text-base text-text-sub">
          {useBackupCode
            ? "Nhập 1 mã dự phòng chưa dùng"
            : "Nhập mã 6 số từ ứng dụng xác thực (TOTP)"}
        </p>
      </div>

      {!useBackupCode ? (
        <>
          <OtpInput
            onComplete={handleComplete}
            disabled={verifyMutation.isPending || !challengeId}
            error={Boolean(error)}
            resetKey={resetKey}
          />
          {error && <p className="text-center text-sm text-danger">{error}</p>}
          {verifyMutation.isPending && (
            <p className="text-center text-sm text-text-sub">Đang xác thực…</p>
          )}
        </>
      ) : (
        <form onSubmit={handleBackupSubmit} className="space-y-3">
          <Input
            value={backupCode}
            onChange={(e) => setBackupCode(e.target.value)}
            placeholder="Nhập mã dự phòng"
            className="text-center tracking-widest"
          />
          {error && <p className="text-center text-sm text-danger">{error}</p>}
          <Button type="submit" className="w-full" disabled={backupSubmitting || !backupCode}>
            {backupSubmitting ? "Đang xác thực…" : "Xác nhận"}
          </Button>
        </form>
      )}

      <button
        type="button"
        onClick={() => {
          setUseBackupCode((v) => !v);
          setError(null);
        }}
        className="flex w-full items-center justify-center gap-1.5 text-base text-ocean-700 hover:underline"
      >
        <KeyRound className="h-3.5 w-3.5" />
        {useBackupCode ? "Dùng mã từ ứng dụng xác thực" : "Dùng mã dự phòng (Backup code)"}
      </button>
    </div>
  );
}
