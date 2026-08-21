import { useCallback, useEffect, useRef } from "react";

type Patch = Record<string, unknown>;

/**
 * Gộp nhiều thay đổi liên tiếp trên CÙNG 1 dòng (permission id) trong khoảng
 * `delayMs` thành 1 lần gọi PATCH duy nhất — đúng yêu cầu "debounce nhẹ ~300ms
 * nếu tick nhiều ô liên tiếp" (Spec_06 mục 2.3). Optimistic UI đã xử lý ở
 * useUpdatePermissionMutation nên việc debounce ở đây chỉ ảnh hưởng THỜI ĐIỂM
 * gọi network, không ảnh hưởng UI hiển thị.
 */
export function usePermissionAutosave(
  applyPatch: (id: string, patch: Patch) => void,
  delayMs = 300
) {
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pendingRef = useRef<Record<string, Patch>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      // Flush toàn bộ thay đổi còn treo khi component unmount (vd đổi scope
      // ngay sau khi tick) — tránh mất thao tác cuối cùng của người dùng.
      Object.entries(timers).forEach(([id, timer]) => {
        clearTimeout(timer);
        const patch = pendingRef.current[id];
        if (patch) applyPatch(id, patch);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleUpdate = useCallback(
    (id: string, patch: Patch) => {
      pendingRef.current[id] = { ...(pendingRef.current[id] ?? {}), ...patch };
      if (timersRef.current[id]) {
        clearTimeout(timersRef.current[id]);
      }
      timersRef.current[id] = setTimeout(() => {
        const merged = pendingRef.current[id];
        delete pendingRef.current[id];
        delete timersRef.current[id];
        applyPatch(id, merged);
      }, delayMs);
    },
    [applyPatch, delayMs]
  );

  return scheduleUpdate;
}
