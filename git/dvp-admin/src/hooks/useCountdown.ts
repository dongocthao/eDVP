import { useCallback, useEffect, useRef, useState } from "react";

/** Đếm ngược (giây) dùng cho nút "Gửi lại mã" — mặc định 47s theo Spec_07. */
export function useCountdown(initialSeconds: number) {
  const [remaining, setRemaining] = useState(initialSeconds);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clear = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const start = useCallback(
    (seconds: number = initialSeconds) => {
      clear();
      setRemaining(seconds);
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clear();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [clear, initialSeconds]
  );

  useEffect(() => {
    start(initialSeconds);
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { remaining, isActive: remaining > 0, start };
}
